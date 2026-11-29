import type { Point } from "circuit-json"
import polygonClipping, { type Polygon, type Ring } from "polygon-clipping"
import { getSolidCutoutOutlinePolygon } from "../boardCutoutGeometry"
import { createPathSegmentRectCutout } from "./createPathSegmentRectCutout"
import type { PathCutoutSlot } from "./types"

const EPSILON = 1e-9
const JOINT_DISK_SEGMENTS = 24

export const buildBentPathCutoutSlots = ({
  id,
  points,
  slotWidth,
  cornerRadius,
}: {
  id: string
  points: Point[]
  slotWidth: number
  cornerRadius: number
}): PathCutoutSlot[] => {
  const pieces: Polygon[] = []
  for (let i = 0; i < points.length - 1; i++) {
    const segRect = createPathSegmentRectCutout({
      id: `${id}_seg_${i}`,
      start: points[i]!,
      end: points[i + 1]!,
      slotWidth,
      cornerRadius,
    })
    const segPoly = getSolidCutoutOutlinePolygon(segRect)
    if (segPoly) {
      pieces.push(segPoly)
    }
  }

  const jointRadius = slotWidth / 2
  for (let i = 1; i < points.length - 1; i++) {
    const center = points[i]!
    const ring: Ring = []
    for (let s = 0; s < JOINT_DISK_SEGMENTS; s++) {
      const angle = (s / JOINT_DISK_SEGMENTS) * Math.PI * 2
      ring.push([
        center.x + jointRadius * Math.cos(angle),
        center.y + jointRadius * Math.sin(angle),
      ])
    }
    pieces.push([ring])
  }

  const [firstPiece, ...restPieces] = pieces
  if (!firstPiece) return []

  const unioned = polygonClipping.union(firstPiece, ...restPieces)
  const slots: PathCutoutSlot[] = []
  for (const polygon of unioned) {
    const rings: Point[][] = []
    for (const ring of polygon) {
      const ringPoints = ring.map(([x, y]) => ({ x, y }))
      if (ringPoints.length > 1) {
        const first = ringPoints[0]!
        const last = ringPoints[ringPoints.length - 1]!
        if (Math.hypot(first.x - last.x, first.y - last.y) <= EPSILON) {
          ringPoints.pop()
        }
      }
      if (ringPoints.length >= 3) {
        rings.push(ringPoints)
      }
    }
    if (rings.length > 0) {
      slots.push({ kind: "polygon", rings })
    }
  }
  return slots
}
