import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertSoupToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import { stringifyGerberCommandLayers } from "src/gerber/stringify-gerber"

test("pcb_fabrication_note_rect with corner_radius emits rounded corners on F_Fab", () => {
  const circuitJson: AnyCircuitElement[] = [
    {
      type: "pcb_board",
      pcb_board_id: "board_0",
      center: { x: 0, y: 0 },
      width: 10,
      height: 10,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    {
      type: "pcb_fabrication_note_rect",
      pcb_fabrication_note_rect_id: "fab_rect_rounded",
      pcb_component_id: "comp_0",
      layer: "top",
      center: { x: 0, y: 0 },
      width: 4,
      height: 2,
      stroke_width: 0.1,
      corner_radius: 0.5,
      is_filled: true,
      has_stroke: true,
    },
  ]

  const topFab =
    stringifyGerberCommandLayers(convertSoupToGerberCommands(circuitJson))
      .F_Fab ?? ""

  expect(topFab).not.toContain("X002000000Y001000000")
  expect(topFab).toContain("X002000000Y000500000D01*")
  expect(topFab).toContain("X001500000Y001000000D01*")
  expect((topFab.match(/D01\*/g) ?? []).length).toBeGreaterThan(20)
})
