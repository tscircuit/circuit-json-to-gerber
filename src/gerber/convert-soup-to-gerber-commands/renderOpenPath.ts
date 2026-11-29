import type { AnyGerberCommand } from "../any_gerber_command"
import type { ApertureTemplateConfig } from "../commands/define_aperture_template"
import { gerberBuilder } from "../gerber-builder"
import { pairs } from "../utils/pairs"
import { findApertureNumber } from "./findApertureNumber"

type Point = { x: number; y: number }

type OpenPathStroke = {
  type: string
  is_stroke_dashed?: boolean
  stroke_width?: number
}

export const renderOpenPath = ({
  element,
  glayer,
  apertureConfig,
  route,
  mapY,
}: {
  element: OpenPathStroke
  glayer: AnyGerberCommand[]
  apertureConfig: ApertureTemplateConfig
  route: Point[]
  mapY: (y: number) => number
}) => {
  if (route.length === 0) return
  const firstPoint = route[0]
  if (!firstPoint) return
  const gerber = gerberBuilder().add("select_aperture", {
    aperture_number: findApertureNumber(glayer, apertureConfig),
  })

  const isDashed = element.is_stroke_dashed === true
  if (!isDashed) {
    gerber.add("move_operation", {
      x: firstPoint.x,
      y: mapY(firstPoint.y),
    })
    for (const point of route.slice(1)) {
      gerber.add("plot_operation", {
        x: point.x,
        y: mapY(point.y),
      })
    }
    glayer.push(...gerber.build())
    return
  }

  const dashLength = Math.max(0.2, (element.stroke_width ?? 0.1) * 4)
  const gapLength = dashLength
  const cycleLength = dashLength + gapLength
  let cycleOffset = 0

  for (const [start, end] of pairs(route)) {
    const dx = end.x - start.x
    const dy = end.y - start.y
    const length = Math.hypot(dx, dy)
    if (length <= 1e-9) continue

    const ux = dx / length
    const uy = dy / length
    let distance = 0
    while (distance < length - 1e-9) {
      if (cycleOffset < dashLength - 1e-9) {
        const stepLength = Math.min(dashLength - cycleOffset, length - distance)
        const dashEndDistance = distance + stepLength
        gerber.add("move_operation", {
          x: start.x + ux * distance,
          y: mapY(start.y + uy * distance),
        })
        gerber.add("plot_operation", {
          x: start.x + ux * dashEndDistance,
          y: mapY(start.y + uy * dashEndDistance),
        })
        distance = dashEndDistance
        cycleOffset += stepLength
      } else {
        const skipLength = Math.min(
          cycleLength - cycleOffset,
          length - distance,
        )
        distance += skipLength
        cycleOffset += skipLength
      }
      if (cycleOffset >= cycleLength - 1e-9) {
        cycleOffset = 0
      }
    }
  }

  glayer.push(...gerber.build())
}
