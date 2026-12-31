import type { PcbFabricationNoteRect } from "circuit-json"
import { getBoundFromCenteredRect } from "@tscircuit/math-utils"

const CORNER_SEGMENTS = 12
const POINT_EPSILON = 1e-9

const isSamePoint = (
  a: { x: number; y: number },
  b: { x: number; y: number },
) => Math.hypot(a.x - b.x, a.y - b.y) <= POINT_EPSILON

export const getFabRectPoints = (element: PcbFabricationNoteRect) => {
  const { center, width, height } = element
  const rawCornerRadius = element.corner_radius
  const cornerRadius =
    typeof rawCornerRadius === "number" &&
    Number.isFinite(rawCornerRadius) &&
    rawCornerRadius > 0 &&
    width > 0 &&
    height > 0
      ? Math.min(rawCornerRadius, width / 2, height / 2)
      : 0

  if (cornerRadius <= 0) {
    const bounds = getBoundFromCenteredRect({
      center,
      width,
      height,
    })

    return [
      { x: bounds.minX, y: bounds.minY },
      { x: bounds.maxX, y: bounds.minY },
      { x: bounds.maxX, y: bounds.maxY },
      { x: bounds.minX, y: bounds.maxY },
    ]
  }

  const insetW = width / 2 - cornerRadius
  const insetH = height / 2 - cornerRadius
  const corners = [
    { x: center.x + insetW, y: center.y + insetH, start: 0 },
    { x: center.x - insetW, y: center.y + insetH, start: Math.PI / 2 },
    { x: center.x - insetW, y: center.y - insetH, start: Math.PI },
    { x: center.x + insetW, y: center.y - insetH, start: (3 * Math.PI) / 2 },
  ]

  const points: Array<{ x: number; y: number }> = []
  for (const corner of corners) {
    for (let i = 0; i <= CORNER_SEGMENTS; i++) {
      const angle = corner.start + (i / CORNER_SEGMENTS) * (Math.PI / 2)
      const point = {
        x: corner.x + cornerRadius * Math.cos(angle),
        y: corner.y + cornerRadius * Math.sin(angle),
      }
      const prev = points[points.length - 1]
      if (!prev || !isSamePoint(prev, point)) {
        points.push(point)
      }
    }
  }

  if (
    points.length > 1 &&
    isSamePoint(points[0]!, points[points.length - 1]!)
  ) {
    points.pop()
  }

  return points
}
