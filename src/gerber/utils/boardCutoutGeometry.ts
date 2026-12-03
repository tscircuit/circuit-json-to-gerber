import type {
  AnyCircuitElement,
  PcbBoard,
  PcbCutout,
  PcbCutoutCircle,
  PcbCutoutPolygon,
  PcbCutoutRect,
  Point,
} from "circuit-json"
import polygonClipping, {
  type MultiPolygon,
  type Polygon,
  type Ring,
} from "polygon-clipping"
import { applyToPoint, compose, rotate, translate } from "transformation-matrix"
import {
  doBoundsOverlap,
  getBoundsFromPoints,
  getBoundFromCenteredRect,
} from "@tscircuit/math-utils"

type SolidCutoutInCircuitJson =
  | PcbCutoutRect
  | PcbCutoutCircle
  | PcbCutoutPolygon

// Used only to approximate curved cutout edges before polygon clipping.
const roundedRectCornerArcSegmentCount = 8
const circleCutoutPolygonSegmentCount = 64

/**
 * Use for one `pcb_board` element when polygon-clipping needs that board's outline.
 */
export const getBoardOutlinePolygon = (board: PcbBoard): Polygon => {
  if (board.outline && board.outline.length > 2) {
    return [board.outline.map((point) => [point.x, point.y])]
  }

  // Boards without an explicit outline are represented by their bounding rectangle.
  const bounds = getBoundFromCenteredRect({
    center: board.center!,
    width: board.width!,
    height: board.height!,
  })

  return [
    [
      [bounds.minX, bounds.minY],
      [bounds.maxX, bounds.minY],
      [bounds.maxX, bounds.maxY],
      [bounds.minX, bounds.maxY],
    ],
  ]
}

/**
 * Use for whole-circuit cutout decisions that must consider every board outline.
 */
export const getBoardOutlinePolygons = (
  circuitJson: AnyCircuitElement[],
): Polygon[] =>
  circuitJson
    .filter((element): element is PcbBoard => element.type === "pcb_board")
    .map(getBoardOutlinePolygon)

const getRectCutoutOutlinePoints = (cutout: PcbCutoutRect): Point[] => {
  const { center, width, height, rotation, corner_radius } = cutout
  const w = width / 2
  const h = height / 2
  const r = Math.max(0, Math.min(corner_radius ?? 0, Math.abs(w), Math.abs(h)))
  let transformMatrix = translate(center.x, center.y)

  if (rotation) {
    transformMatrix = compose(
      transformMatrix,
      rotate((rotation * Math.PI) / 180),
    )
  }

  if (r === 0) {
    return [
      { x: -w, y: h },
      { x: w, y: h },
      { x: w, y: -h },
      { x: -w, y: -h },
    ].map((point) => applyToPoint(transformMatrix, point))
  }

  const points: Point[] = []
  const corners = [
    { center: { x: w - r, y: h - r }, start: Math.PI / 2, end: 0 },
    { center: { x: w - r, y: -h + r }, start: 0, end: -Math.PI / 2 },
    { center: { x: -w + r, y: -h + r }, start: -Math.PI / 2, end: -Math.PI },
    { center: { x: -w + r, y: h - r }, start: Math.PI, end: Math.PI / 2 },
  ]

  // Approximate each rounded corner with short linear segments for clipping.
  for (const corner of corners) {
    for (let i = 0; i <= roundedRectCornerArcSegmentCount; i++) {
      const t = i / roundedRectCornerArcSegmentCount
      const angle = corner.start + (corner.end - corner.start) * t
      points.push({
        x: corner.center.x + r * Math.cos(angle),
        y: corner.center.y + r * Math.sin(angle),
      })
    }
  }

  return points.map((point) => applyToPoint(transformMatrix, point))
}

const getCircleCutoutOutlinePolygon = (cutout: PcbCutoutCircle): Polygon => {
  const points: Ring = []
  for (let i = 0; i < circleCutoutPolygonSegmentCount; i++) {
    const angle = (i / circleCutoutPolygonSegmentCount) * Math.PI * 2
    points.push([
      cutout.center.x + cutout.radius * Math.cos(angle),
      cutout.center.y + cutout.radius * Math.sin(angle),
    ])
  }
  return [points]
}

/**
 * Use for one solid circuit-json cutout when polygon-clipping needs its closed outline.
 */
export const getSolidCutoutOutlinePolygon = (
  cutout: PcbCutout,
): Polygon | null => {
  if (cutout.shape === "rect") {
    return [
      getRectCutoutOutlinePoints(cutout).map((point) => [point.x, point.y]),
    ]
  }
  if (cutout.shape === "circle") {
    return getCircleCutoutOutlinePolygon(cutout)
  }
  if (cutout.shape === "polygon") {
    return [cutout.points.map((point) => [point.x, point.y])]
  }
  return null
}

/**
 * Use when the caller still has a circuit-json cutout and needs to know whether
 * that cutout can become a closed clipping polygon.
 */
export const isSolidCutoutInCircuitJson = (
  cutout: PcbCutout,
): cutout is SolidCutoutInCircuitJson =>
  cutout.shape === "rect" ||
  cutout.shape === "circle" ||
  cutout.shape === "polygon"

/**
 * Use when the caller must convert an arbitrary circuit element into a circle cutout.
 */
export const isCircleCutoutInCircuitJson = (
  element: AnyCircuitElement,
): element is PcbCutoutCircle =>
  element.type === "pcb_cutout" && element.shape === "circle"

// Clip connected openings together. Keep isolated internal cutouts on the
// native Gerber path so circles and rounded corners retain their exact arcs.
export function classifyBoardCutouts(
  circuitJson: AnyCircuitElement[],
  boards: Polygon[],
) {
  const merged = new Map<PcbCutout, Polygon>()
  const internal = new Set<PcbCutout>()
  if (!boards.length) return { merged, internal }

  const candidates = []
  for (const cutout of circuitJson) {
    if (cutout.type !== "pcb_cutout") continue
    const polygon = getSolidCutoutOutlinePolygon(cutout)
    if (!polygon) continue
    const bounds = getBoundsFromPoints(polygon[0].map(([x, y]) => ({ x, y })))
    if (!bounds) continue

    for (const board of boards) {
      if (!polygonClipping.intersection(board, polygon).length) continue
      // A flush notch removes material without adding a hole.
      const addsHole = polygonClipping
        .difference(board, polygon)
        .some((part) => part.length > 1)
      if (!addsHole || polygonClipping.difference(polygon, board).length) {
        merged.set(cutout, polygon)
      } else {
        internal.add(cutout)
      }
    }
    if (merged.has(cutout) || internal.has(cutout))
      candidates.push({ cutout, polygon, bounds })
  }

  candidates.sort((a, b) => a.bounds.minX - b.bounds.minX)
  for (const [i, a] of candidates.entries()) {
    for (let j = i + 1; j < candidates.length; j++) {
      const b = candidates[j]
      if (b.bounds.minX > a.bounds.maxX) break
      if (merged.has(a.cutout) && merged.has(b.cutout)) continue
      if (!doBoundsOverlap(a.bounds, b.bounds)) continue
      // A single union polygon includes overlaps and shared edges, but
      // excludes point contacts. The final board subtraction joins whole chains.
      if (polygonClipping.union(a.polygon, b.polygon).length !== 1) continue
      merged.set(a.cutout, a.polygon)
      merged.set(b.cutout, b.polygon)
    }
  }
  return { merged, internal }
}

/**
 * Use after collecting merged cutout polygons to produce the final board outline
 * geometry that should be emitted on Edge.Cuts.
 */
export const subtractCutoutOutlinePolygonsFromBoardOutline = ({
  boardOutlinePolygon,
  mergedCutoutOutlinePolygons,
}: {
  boardOutlinePolygon: Polygon
  mergedCutoutOutlinePolygons: Polygon[]
}): MultiPolygon => {
  if (mergedCutoutOutlinePolygons.length === 0) {
    return [boardOutlinePolygon]
  }

  return polygonClipping.difference(
    boardOutlinePolygon,
    ...mergedCutoutOutlinePolygons,
  )
}
