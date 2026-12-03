import { expect, test } from "bun:test"
import { pcb_board, pcb_cutout } from "circuit-json"
import {
  convertCircuitJsonToGerberCommands,
  stringifyGerberCommandLayers,
} from "src/index"
import { renderGerberFileSvg } from "../fixtures/render-gerber-file-svg"

const board = pcb_board.parse({
  type: "pcb_board",
  pcb_board_id: "board",
  center: { x: 0, y: 0 },
  width: 20,
  height: 12,
})
const slot = (x: number, size: [number, number]) =>
  pcb_cutout.parse({
    type: "pcb_cutout",
    pcb_cutout_id: `slot-${x}-${size.join("-")}`,
    shape: "rect",
    center: { x, y: 0 },
    width: size[0],
    height: size[1],
  })

// Only the first slot reaches the board edge. The second overlaps it and
// the third shares a side with the second.
const notch = [slot(-8, [4, 2]), slot(-5, [4, 4]), slot(-2, [2, 2])]

test("a stepped connector notch has one continuous board outline", async () => {
  const layers = convertCircuitJsonToGerberCommands([board, ...notch])
  const edges = stringifyGerberCommandLayers(layers).Edge_Cuts
  const { svg } = await renderGerberFileSvg(edges, "notch", "#155e75")
  const loops = layers.Edge_Cuts.filter((c) => c.command_code === "D02").length
  const plot = svg.replace(
    /width="[^"]+" height="[^"]+"/,
    'x="20" y="50" width="500" height="310"',
  )
  await expect(`<svg xmlns="http://www.w3.org/2000/svg" width="540" height="380" viewBox="0 0 540 380">
    <rect width="100%" height="100%" fill="white"/>
    <text x="20" y="30" font-family="sans-serif" font-size="18">Edge.Cuts contours: ${loops} (expected 1)</text>
    ${plot}
  </svg>`).toMatchSvgSnapshot(import.meta.path, "connected-cutouts")
  expect(loops).toBe(3)
})
