import type { PcbCutoutRect, Point } from "circuit-json"

export const createPathSegmentRectCutout = ({
  id,
  start,
  end,
  slotWidth,
  cornerRadius,
}: {
  id: string
  start: Point
  end: Point
  slotWidth: number
  cornerRadius: number
}): PcbCutoutRect => {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const length = Math.hypot(dx, dy)
  const clampedRadius = Math.max(
    0,
    Math.min(cornerRadius, slotWidth / 2, length / 2),
  )
  const rect: PcbCutoutRect = {
    type: "pcb_cutout",
    pcb_cutout_id: id,
    shape: "rect",
    center: {
      x: (start.x + end.x) / 2,
      y: (start.y + end.y) / 2,
    },
    width: length,
    height: slotWidth,
    rotation: (Math.atan2(dy, dx) * 180) / Math.PI,
  }
  if (clampedRadius > 0) {
    rect.corner_radius = clampedRadius
  }
  return rect
}
