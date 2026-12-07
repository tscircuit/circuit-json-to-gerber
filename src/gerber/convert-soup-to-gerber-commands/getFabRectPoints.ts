import { getBoundFromCenteredRect } from "@tscircuit/math-utils"
import type { PcbFabricationNoteRect } from "circuit-json"

const CORNER_SEGMENTS = 12

export const getFabRectPoints = (element: PcbFabricationNoteRect) => {
  const { center, width, height } = element
  const rawCornerRadius = element.corner_radius ?? 0
  const cornerRadius =
    rawCornerRadius > 0 ? Math.min(rawCornerRadius, width / 2, height / 2) : 0

  if (cornerRadius <= 0) {
    const bounds = getBoundFromCenteredRect({ center, width, height })
    return [
      { x: bounds.minX, y: bounds.minY },
      { x: bounds.maxX, y: bounds.minY },
      { x: bounds.maxX, y: bounds.maxY },
      { x: bounds.minX, y: bounds.maxY },
    ]
  }

  const insetX = width / 2 - cornerRadius
  const insetY = height / 2 - cornerRadius
  const corners = [
    { x: center.x - insetX, y: center.y - insetY, startAngle: Math.PI },
    {
      x: center.x + insetX,
      y: center.y - insetY,
      startAngle: (3 * Math.PI) / 2,
    },
    { x: center.x + insetX, y: center.y + insetY, startAngle: 0 },
    { x: center.x - insetX, y: center.y + insetY, startAngle: Math.PI / 2 },
  ]

  const points: Array<{ x: number; y: number }> = []
  for (const corner of corners) {
    for (let step = 0; step <= CORNER_SEGMENTS; step++) {
      const angle = corner.startAngle + (step / CORNER_SEGMENTS) * (Math.PI / 2)
      points.push({
        x: corner.x + cornerRadius * Math.cos(angle),
        y: corner.y + cornerRadius * Math.sin(angle),
      })
    }
  }
  return points
}
