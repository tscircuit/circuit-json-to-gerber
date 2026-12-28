import { expect, test } from "bun:test"
import type { PcbCutoutRect } from "circuit-json"
import { convertCircuitJsonToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import { panelBoardOutlines } from "tests/fixtures/panel-board-outlines"

const slot = (
  id: string,
  { x, y, height }: { x: number; y: number; height: number },
): PcbCutoutRect => ({
  type: "pcb_cutout",
  shape: "rect",
  pcb_cutout_id: id,
  pcb_panel_id: "panel",
  center: { x, y },
  width: 4,
  height,
})

for (const flip_y_axis of [false, true]) {
  test(`panel routing slots open into the rail at the perimeter (flip ${flip_y_axis})`, () => {
    // The panel spans (-30,-15) to (30,15). The first opening is flush
    // with its top edge. The second crosses it and continues into a slot.
    const { Edge_Cuts } = convertCircuitJsonToGerberCommands(
      [
        ...panelBoardOutlines,
        slot("flush", { x: -15, y: 13, height: 4 }),
        slot("continuation", { x: 15, y: 12, height: 2 }),
        slot("crossing", { x: 15, y: 14, height: 4 }),
      ],
      { flip_y_axis },
    )

    const path = Edge_Cuts.flatMap((cmd) =>
      cmd.command_code === "D01" || cmd.command_code === "D02"
        ? [[cmd.command_code, cmd.x, flip_y_axis ? -cmd.y : cmd.y]]
        : [],
    )
    expect(path).toEqual([
      ["D02", -30, -15],
      ["D01", 30, -15],
      ["D01", 30, 15],
      ["D01", 17, 15],
      ["D01", 17, 11],
      ["D01", 13, 11],
      ["D01", 13, 15],
      ["D01", -13, 15],
      ["D01", -13, 11],
      ["D01", -17, 11],
      ["D01", -17, 15],
      ["D01", -30, 15],
      ["D01", -30, -15],
    ])
  })
}

test("a slot crossing a child board edge remains internal to the panel", () => {
  const { Edge_Cuts } = convertCircuitJsonToGerberCommands([
    ...panelBoardOutlines,
    slot("internal", { x: 15, y: 10, height: 4 }),
  ])
  expect(Edge_Cuts.filter((cmd) => cmd.command_code === "D02")).toHaveLength(2)
})
