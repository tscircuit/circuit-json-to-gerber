import type { Point } from "circuit-json"
import type { PolylineSegment } from "./types"

const EPSILON = 1e-9

export const slicePathCutoutPolyline = ({
  segments,
  startDist,
  endDist,
}: {
  segments: PolylineSegment[]
  startDist: number
  endDist: number
}): Point[] => {
  const points: Point[] = []
  for (const seg of segments) {
    if (seg.length <= EPSILON) continue
    if (seg.endDist <= startDist + EPSILON) continue
    if (seg.startDist >= endDist - EPSILON) break

    const segStart = Math.max(seg.startDist, startDist)
    const segEnd = Math.min(seg.endDist, endDist)
    const tStart = Math.max(
      0,
      Math.min(1, (segStart - seg.startDist) / seg.length),
    )
    const tEnd = Math.max(0, Math.min(1, (segEnd - seg.startDist) / seg.length))

    const pStart: Point = {
      x: seg.start.x + (seg.end.x - seg.start.x) * tStart,
      y: seg.start.y + (seg.end.y - seg.start.y) * tStart,
    }
    const pEnd: Point = {
      x: seg.start.x + (seg.end.x - seg.start.x) * tEnd,
      y: seg.start.y + (seg.end.y - seg.start.y) * tEnd,
    }

    const lastBeforeStart = points[points.length - 1]
    if (
      !lastBeforeStart ||
      Math.hypot(pStart.x - lastBeforeStart.x, pStart.y - lastBeforeStart.y) >
        EPSILON
    ) {
      points.push(pStart)
    }

    const lastBeforeEnd = points[points.length - 1]
    if (
      !lastBeforeEnd ||
      Math.hypot(pEnd.x - lastBeforeEnd.x, pEnd.y - lastBeforeEnd.y) > EPSILON
    ) {
      points.push(pEnd)
    }
  }
  return points
}
