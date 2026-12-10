import type { AnyCircuitElement } from "circuit-json"
import gerberParser from "gerber-parser"
import gerberToSvg from "gerber-to-svg"

type Point = { x: number; y: number }

export type SlotCase = {
  name: string
  hole: AnyCircuitElement
  plated: boolean
  start: Point
  end: Point
  diameter: number
}

export const slotCases: SlotCase[] = [
  {
    name: "Horizontal NPTH pill",
    hole: {
      type: "pcb_hole",
      pcb_hole_id: "npth",
      hole_shape: "pill",
      x: 0,
      y: 0,
      hole_width: 6,
      hole_height: 1.5,
    },
    plated: false,
    start: { x: -2.25, y: 0 },
    end: { x: 2.25, y: 0 },
    diameter: 1.5,
  },
  {
    name: "Rotated NPTH pill",
    hole: {
      type: "pcb_hole",
      pcb_hole_id: "rotated-npth",
      hole_shape: "rotated_pill",
      x: 0,
      y: 0,
      hole_width: 1,
      hole_height: 5,
      ccw_rotation: 45,
    },
    plated: false,
    start: { x: Math.SQRT2, y: -Math.SQRT2 },
    end: { x: -Math.SQRT2, y: Math.SQRT2 },
    diameter: 1,
  },
  {
    name: "Vertical PTH pill",
    hole: {
      type: "pcb_plated_hole",
      pcb_plated_hole_id: "pth",
      shape: "pill",
      x: 0,
      y: 0,
      outer_width: 2,
      outer_height: 7,
      ccw_rotation: 0,
      hole_width: 1.5,
      hole_height: 6,
      layers: ["top", "bottom"],
    },
    plated: true,
    start: { x: 0, y: -2.25 },
    end: { x: 0, y: 2.25 },
    diameter: 1.5,
  },
  {
    name: "Rotated PTH slot with drill offset",
    hole: {
      type: "pcb_plated_hole",
      pcb_plated_hole_id: "offset-pth",
      shape: "rotated_pill_hole_with_rect_pad",
      hole_shape: "rotated_pill",
      pad_shape: "rect",
      x: 1,
      y: -1,
      hole_width: 4,
      hole_height: 1,
      hole_ccw_rotation: 30,
      rect_pad_width: 5,
      rect_pad_height: 3,
      rect_ccw_rotation: 0,
      hole_offset_x: 0.5,
      hole_offset_y: -0.25,
      layers: ["top", "bottom"],
    },
    plated: true,
    start: { x: 1.5 - (1.5 * Math.sqrt(3)) / 2, y: -2 },
    end: { x: 1.5 + (1.5 * Math.sqrt(3)) / 2, y: -0.5 },
    diameter: 1,
  },
]

export const readExcellon = (drill: string) =>
  new Promise<{
    diameters: number[]
    operations: Array<{ op: string; coord: Point }>
  }>((resolve, reject) => {
    const parser = gerberParser({ filetype: "drill" })
    const diameters: number[] = []
    const operations: Array<{ op: string; coord: Point }> = []
    parser.on("data", (command) => {
      if (command.type === "tool") diameters.push(command.tool.params[0])
      if (command.type === "op") {
        operations.push({ op: command.op, coord: command.coord })
      }
    })
    parser.on("error", reject)
    parser.on("end", () => resolve({ diameters, operations }))
    parser.end(drill)
  })

const renderNativeDrill = (drill: string, id: string) =>
  new Promise<string>((resolve, reject) => {
    const converter = gerberToSvg(drill, { id, filetype: "drill" }, (error) => {
      if (error) return reject(error)
      const plotted = gerberToSvg.clone(converter)
      // A shared symmetric window keeps the renderer's Y reflection about
      // the board origin, including for off-center holes.
      plotted.viewBox = [-5000, -4000, 10000, 8000]
      resolve(
        gerberToSvg.render(plotted, {
          id: `${id}-readback`,
          width: 430,
          height: 150,
          color: "#f97316",
        }),
      )
    })
  })

/** Render the actual file without the snapshot preload's slot reconstruction. */
export const renderSlotReadback = async (drills: string[], flipY: boolean) => {
  const rows = await Promise.all(
    slotCases.map(async (slot, index) => {
      const actual = await renderNativeDrill(drills[index]!, `slot-${index}`)
      const y = (value: number) => value * (flipY ? 1 : -1) * 1000
      const expected = `<svg width="430" height="150" viewBox="-5000 -4000 10000 8000"><line x1="${slot.start.x * 1000}" y1="${y(slot.start.y)}" x2="${slot.end.x * 1000}" y2="${y(slot.end.y)}" stroke="#38bdf8" stroke-width="${slot.diameter * 1000}" stroke-linecap="round"/></svg>`
      return `<g transform="translate(20 ${104 + index * 196})"><text y="0" font-size="17">${slot.name}</text><g transform="translate(0 16)">${expected}</g><g transform="translate(470 16)">${actual}</g></g>`
    }),
  )
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="960" height="900" viewBox="0 0 960 900"><rect width="960" height="900" fill="#111827"/><g font-family="sans-serif" fill="#e2e8f0"><text x="20" y="32" font-size="24">Excellon slot readback — flip_y_axis=${flipY}</text><text x="20" y="67" font-size="17">Circuit JSON slot</text><text x="490" y="67" font-size="17">Export read by gerber-to-svg</text>${rows.join("")}</g></svg>`
}
