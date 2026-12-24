import type { PcbCopperPour } from "circuit-json"
import {
  applyToPoint,
  compose,
  identity,
  rotate,
  translate,
} from "transformation-matrix"

type Point2D = { x: number; y: number }
type Ring = { vertices: Array<{ x: number; y: number; bulge?: number }> }
type Bounds = { minX: number; maxX: number; minY: number; maxY: number }

const ARC_SEGMENTS = 8

const sampleRingPoints = (ring: Ring | undefined): Point2D[] => {
  const vertices = ring?.vertices
  if (!vertices || vertices.length === 0) return []
  const points: Point2D[] = []
  const n = vertices.length

  for (let i = 0; i < n; i++) {
    const start = vertices[i]
    const end = vertices[(i + 1) % n]
    points.push({ x: start.x, y: start.y })

    const bulge = start.bulge
    if (!bulge || Math.abs(bulge) < 1e-9) continue

    const dx = end.x - start.x
    const dy = end.y - start.y
    const d = Math.hypot(dx, dy)
    if (d < 1e-9) continue

    const theta = 4 * Math.atan(Math.abs(bulge))
    const sinHalf = Math.sin(theta / 2)
    if (Math.abs(sinHalf) < 1e-9) continue

    const radius = d / (2 * sinHalf)
    const alpha = (Math.PI - theta) / 2
    const phi = Math.atan2(dy, dx)
    const angleToCenter = phi + (bulge > 0 ? alpha : -alpha)
    const cx = start.x + radius * Math.cos(angleToCenter)
    const cy = start.y + radius * Math.sin(angleToCenter)
    const startAngle = Math.atan2(start.y - cy, start.x - cx)
    const sweep = bulge > 0 ? theta : -theta

    for (let step = 1; step < ARC_SEGMENTS; step++) {
      const angle = startAngle + (sweep * step) / ARC_SEGMENTS
      points.push({
        x: cx + radius * Math.cos(angle),
        y: cy + radius * Math.sin(angle),
      })
    }
  }

  return points
}

const getBounds = (points: Point2D[]): Bounds | null => {
  if (points.length === 0) return null
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const pt of points) {
    if (pt.x < minX) minX = pt.x
    if (pt.x > maxX) maxX = pt.x
    if (pt.y < minY) minY = pt.y
    if (pt.y > maxY) maxY = pt.y
  }
  return { minX, maxX, minY, maxY }
}

const boundsOverlap = (a: Bounds, b: Bounds): boolean =>
  a.minX <= b.maxX && a.maxX >= b.minX && a.minY <= b.maxY && a.maxY >= b.minY

const getAbsPolygonArea = (points: Point2D[]): number => {
  if (points.length < 3) return 0
  let sum = 0
  for (let i = 0; i < points.length; i++) {
    const p1 = points[i]
    const p2 = points[(i + 1) % points.length]
    sum += p1.x * p2.y - p2.x * p1.y
  }
  return Math.abs(sum) / 2
}

const isPointInPolygon = (point: Point2D, polygon: Point2D[]): boolean => {
  if (polygon.length < 3) return false
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x
    const yi = polygon[i].y
    const xj = polygon[j].x
    const yj = polygon[j].y
    const intersects =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi
    if (intersects) inside = !inside
  }
  return inside
}

const getPourOuterPolygon = (pour: PcbCopperPour): Point2D[] => {
  if (pour.shape === "brep") {
    return sampleRingPoints(pour.brep_shape?.outer_ring)
  }
  if (pour.shape === "rect") {
    const w = (pour.width as number) / 2
    const h = (pour.height as number) / 2
    const corners = [
      { x: -w, y: h },
      { x: w, y: h },
      { x: w, y: -h },
      { x: -w, y: -h },
    ]
    let matrix = identity()
    if (pour.rotation) {
      matrix = rotate(((pour.rotation as number) * Math.PI) / 180)
    }
    matrix = compose(translate(pour.center.x, pour.center.y), matrix)
    return corners.map((pt) => applyToPoint(matrix, pt))
  }
  if (pour.shape === "polygon") {
    return pour.points.map((pt) => ({ x: pt.x, y: pt.y }))
  }
  return []
}

const getProbePoints = (polygon: Point2D[]): Point2D[] => {
  if (polygon.length === 0) return []
  const probes: Point2D[] = []
  let sumX = 0
  let sumY = 0
  for (let i = 0; i < polygon.length; i++) {
    const p1 = polygon[i]
    const p2 = polygon[(i + 1) % polygon.length]
    sumX += p1.x
    sumY += p1.y
    probes.push(p1)
    probes.push({ x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 })
  }
  probes.push({ x: sumX / polygon.length, y: sumY / polygon.length })
  return probes
}

/**
 * Orders copper pours on a single layer so any BRep pour whose clear-polarity
 * inner rings enclose another pour is emitted before the enclosed island pour.
 * Independent pours keep their original declaration order.
 */
export const orderCopperPoursOuterFirst = (
  pours: PcbCopperPour[],
): PcbCopperPour[] => {
  if (pours.length <= 1) return pours
  const hasBrepInnerRings = pours.some(
    (pour) =>
      pour.shape === "brep" && (pour.brep_shape?.inner_rings?.length ?? 0) > 0,
  )
  if (!hasBrepInnerRings) return pours

  const info = pours.map((pour) => {
    const outerPoly = getPourOuterPolygon(pour)
    const outerBounds = getBounds(outerPoly)
    const outerArea = getAbsPolygonArea(outerPoly)
    const probes = getProbePoints(outerPoly)
    const innerRings =
      pour.shape === "brep" && pour.brep_shape?.inner_rings
        ? pour.brep_shape.inner_rings
            .map((ring) => {
              const poly = sampleRingPoints(ring)
              const bounds = getBounds(poly)
              return bounds && poly.length >= 3 ? { poly, bounds } : null
            })
            .filter(
              (ring): ring is { poly: Point2D[]; bounds: Bounds } =>
                ring !== null,
            )
        : []
    return { outerBounds, outerArea, probes, innerRings }
  })

  const n = pours.length
  const inDegree = new Array<number>(n).fill(0)
  const dependents: number[][] = Array.from({ length: n }, () => [])

  for (let outerIdx = 0; outerIdx < n; outerIdx++) {
    const outer = info[outerIdx]
    if (outer.innerRings.length === 0) continue

    for (let innerIdx = 0; innerIdx < n; innerIdx++) {
      if (outerIdx === innerIdx) continue
      const inner = info[innerIdx]
      if (!inner.outerBounds || inner.probes.length === 0) continue
      if (outer.outerArea <= inner.outerArea + 1e-9) continue

      const clearsInner = outer.innerRings.some(
        (hole) =>
          boundsOverlap(hole.bounds, inner.outerBounds!) &&
          inner.probes.some((pt) => isPointInPolygon(pt, hole.poly)),
      )
      if (clearsInner) {
        dependents[outerIdx].push(innerIdx)
        inDegree[innerIdx]++
      }
    }
  }

  const emitted = new Array<boolean>(n).fill(false)
  const ordered: PcbCopperPour[] = []

  while (ordered.length < n) {
    let nextIdx = -1
    for (let i = 0; i < n; i++) {
      if (!emitted[i] && inDegree[i] === 0) {
        nextIdx = i
        break
      }
    }
    if (nextIdx === -1) {
      for (let i = 0; i < n; i++) {
        if (!emitted[i]) {
          emitted[i] = true
          ordered.push(pours[i])
        }
      }
      break
    }
    emitted[nextIdx] = true
    ordered.push(pours[nextIdx])
    for (const dep of dependents[nextIdx]) {
      inDegree[dep]--
    }
  }

  return ordered
}
