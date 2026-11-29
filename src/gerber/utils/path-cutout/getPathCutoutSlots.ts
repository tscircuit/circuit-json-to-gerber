import type { PcbCutoutPath } from "circuit-json"
import { buildBentPathCutoutSlots } from "./buildBentPathCutoutSlots"
import { createPathSegmentRectCutout } from "./createPathSegmentRectCutout"
import { slicePathCutoutPolyline } from "./slicePathCutoutPolyline"
import type { PathCutoutSlot, PolylineSegment } from "./types"

const EPSILON = 1e-9

/**
 * Expands a `pcb_cutout` with `shape: "path"` into closed slot geometries
 * (exact rotated rectangles for straight slots, and unioned polygons for
 * multi-segment bent slots).
 */
export const getPathCutoutSlots = (cutout: PcbCutoutPath): PathCutoutSlot[] => {
  if (
    !Array.isArray(cutout.route) ||
    cutout.route.length < 2 ||
    !Number.isFinite(cutout.slot_width) ||
    cutout.slot_width <= 0
  ) {
    return []
  }

  const segments: PolylineSegment[] = []
  let dist = 0
  for (let i = 0; i < cutout.route.length - 1; i++) {
    const start = cutout.route[i]!
    const end = cutout.route[i + 1]!
    const length = Math.hypot(end.x - start.x, end.y - start.y)
    if (length <= EPSILON) continue
    segments.push({
      start,
      end,
      startDist: dist,
      endDist: dist + length,
      length,
    })
    dist += length
  }

  if (segments.length === 0 || dist <= EPSILON) return []

  const cornerRadius =
    typeof cutout.slot_corner_radius === "number" &&
    Number.isFinite(cutout.slot_corner_radius)
      ? Math.max(0, cutout.slot_corner_radius)
      : 0

  const isDashed =
    typeof cutout.slot_length === "number" &&
    Number.isFinite(cutout.slot_length) &&
    cutout.slot_length > EPSILON &&
    typeof cutout.space_between_slots === "number" &&
    Number.isFinite(cutout.space_between_slots) &&
    cutout.space_between_slots > EPSILON

  const intervals: Array<[number, number]> = []
  if (isDashed) {
    const pitch = cutout.slot_length! + cutout.space_between_slots!
    for (let start = 0; start < dist - EPSILON; start += pitch) {
      const end = Math.min(start + cutout.slot_length!, dist)
      if (end - start > EPSILON) {
        intervals.push([start, end])
      }
    }
  } else {
    intervals.push([0, dist])
  }

  const slots: PathCutoutSlot[] = []
  for (const [index, [startDist, endDist]] of intervals.entries()) {
    const subPoints = slicePathCutoutPolyline({ segments, startDist, endDist })
    if (subPoints.length < 2) continue
    const slotId = `${cutout.pcb_cutout_id}_slot_${index}`
    if (subPoints.length === 2) {
      slots.push({
        kind: "rect",
        cutout: createPathSegmentRectCutout({
          id: slotId,
          start: subPoints[0]!,
          end: subPoints[1]!,
          slotWidth: cutout.slot_width,
          cornerRadius,
        }),
      })
    } else {
      slots.push(
        ...buildBentPathCutoutSlots({
          id: slotId,
          points: subPoints,
          slotWidth: cutout.slot_width,
          cornerRadius,
        }),
      )
    }
  }

  return slots
}
