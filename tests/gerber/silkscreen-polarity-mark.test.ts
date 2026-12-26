import { expect, test } from "bun:test"
import { Resvg } from "@resvg/resvg-js"
import {
  pcb_board,
  pcb_silkscreen_graphic,
  pcb_silkscreen_line,
} from "circuit-json"
import { convertCircuitJsonToGerberFiles } from "../../src"
import { renderGerberFileSvg } from "../fixtures/render-gerber-file-svg"

// A plus sign printed inside the transparent center of a separate graphic.
const board = pcb_board.parse({
  type: "pcb_board",
  pcb_board_id: "board",
  width: 12,
  height: 12,
  center: { x: 0, y: 0 },
  num_layers: 2,
})

for (const layer of ["top", "bottom"] as const) {
  test(`a ${layer} polarity mark survives either drawing order`, async () => {
    const silk = { layer, pcb_component_id: "battery" }
    const line = (id: string, x: number, y: number) =>
      pcb_silkscreen_line.parse({
        ...silk,
        type: "pcb_silkscreen_line",
        pcb_silkscreen_line_id: id,
        stroke_width: 0.3,
        x1: -x,
        y1: -y,
        x2: x,
        y2: y,
      })
    const plus = [line("horizontal", 1, 0), line("vertical", 0, 1)]
    const frame = pcb_silkscreen_graphic.parse({
      ...silk,
      type: "pcb_silkscreen_graphic",
      pcb_silkscreen_graphic_id: "frame",
      shape: "brep",
      brep_shape: {
        outer_ring: {
          vertices: [
            { x: -4, y: -4 },
            { x: -4, y: 4 },
            { x: 4, y: 4 },
            { x: 4, y: -4 },
          ],
        },
        inner_rings: [
          {
            vertices: [
              { x: -2, y: -2 },
              { x: 2, y: -2 },
              { x: 2, y: 2 },
              { x: -2, y: 2 },
            ],
          },
        ],
      },
    })

    for (const marks of [
      [frame, ...plus],
      [...plus, frame],
    ]) {
      const files = convertCircuitJsonToGerberFiles([board, ...marks])
      const file = layer === "top" ? "F_SilkScreen.gbr" : "B_SilkScreen.gbr"
      const { svg } = await renderGerberFileSvg(files[file], "silk", "#fff")
      const image = new Resvg(svg, {
        fitTo: { mode: "width", value: 160 },
        font: { loadSystemFonts: false },
      }).render()
      // 8 mm frame at 20 pixels/mm. Sample well away from every boundary.
      const pixels = image.pixels
      const alpha = (x: number, y: number) =>
        pixels[((80 + y * 20) * image.width + 80 + x * 20) * 4 + 3]
      expect(alpha(3, 0)).toBe(255)
      expect(alpha(1.5, 0)).toBe(0)
      expect(alpha(0.5, 0)).toBe(255)
      expect(alpha(0, 0.5)).toBe(255)
    }
  })
}
