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
  expect(loops).toBe(1)
  expect(boardArea(layers.Edge_Cuts)).toBe(214)
})

// Signed area subtracts holes from the board and counts overlapping cuts twice
// if the exporter leaves their contours separate.
function boardArea(
  edges: ReturnType<typeof convertCircuitJsonToGerberCommands>["Edge_Cuts"],
) {
  let area = 0
  let previous = { x: 0, y: 0 }
  for (const point of edges) {
    if (point.command_code !== "D01" && point.command_code !== "D02") continue
    if (point.command_code === "D01")
      area += previous.x * point.y - previous.y * point.x
    previous = point
  }
  return Math.abs(area) / 2
}

test("overlapping internal slots form one opening and preserve a separate slot", () => {
  const cuts = [slot(0, [6, 2]), slot(0, [2, 6]), slot(7, [2, 2])]
  for (const flip_y_axis of [false, true]) {
    const { Edge_Cuts } = convertCircuitJsonToGerberCommands([board, ...cuts], {
      flip_y_axis,
    })
    expect(Edge_Cuts.filter((c) => c.command_code === "D02")).toHaveLength(3)
    // 240 - (12 + 12 - 4) - 4
    expect(boardArea(Edge_Cuts)).toBe(216)
  }
})

test("reversing cutout order preserves the notch and unrelated circular arcs", () => {
  const circle = pcb_cutout.parse({
    type: "pcb_cutout",
    pcb_cutout_id: "circle",
    shape: "circle",
    center: { x: 6, y: 0 },
    radius: 1,
  })
  const { Edge_Cuts } = convertCircuitJsonToGerberCommands([
    board,
    circle,
    ...[...notch].reverse(),
  ])
  expect(Edge_Cuts.filter((c) => c.command_code === "D02")).toHaveLength(2)
  expect(
    Edge_Cuts.filter((c) => c.command_code === "D01" && c.i !== undefined),
  ).toHaveLength(2)
})
