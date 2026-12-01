import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { stringifyGerberCommandLayers } from "src/gerber/stringify-gerber"
import { convertSoupToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"

const PAD_CORNER_RADIUS = 0.4
const PASTE_CORNER_RADIUS = 0.28

// tscircuit/core#4800: paste under rounded pads carries corner_radius, so the
// stencil openings should be rounded like the pads.
const circuitJson: AnyCircuitElement[] = [
  {
    type: "pcb_board",
    pcb_board_id: "pcb_board_0",
    center: { x: 0, y: 0 },
    width: 8,
    height: 5,
    num_layers: 2,
    thickness: 1.6,
    material: "fr4",
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "pad_rect",
    pcb_component_id: "pcb_component_1",
    layer: "top",
    shape: "rect",
    x: -2,
    y: 0,
    width: 2,
    height: 1.5,
    corner_radius: PAD_CORNER_RADIUS,
  },
  {
    type: "pcb_solder_paste",
    pcb_solder_paste_id: "paste_rect",
    pcb_smtpad_id: "pad_rect",
    pcb_component_id: "pcb_component_1",
    layer: "top",
    shape: "rect",
    x: -2,
    y: 0,
    width: 1.4,
    height: 1.05,
    corner_radius: PASTE_CORNER_RADIUS,
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "pad_rotated_rect",
    pcb_component_id: "pcb_component_1",
    layer: "top",
    shape: "rotated_rect",
    x: 2,
    y: 0,
    width: 2,
    height: 1.5,
    corner_radius: PAD_CORNER_RADIUS,
    ccw_rotation: 30,
  },
  {
    type: "pcb_solder_paste",
    pcb_solder_paste_id: "paste_rotated_rect",
    pcb_smtpad_id: "pad_rotated_rect",
    pcb_component_id: "pcb_component_1",
    layer: "top",
    shape: "rotated_rect",
    x: 2,
    y: 0,
    width: 1.4,
    height: 1.05,
    corner_radius: PASTE_CORNER_RADIUS,
    ccw_rotation: 30,
  },
]

test("repro: rounded rect solder paste exports rounded stencil openings", async () => {
  const gerberOutput = stringifyGerberCommandLayers(
    convertSoupToGerberCommands(circuitJson),
  )

  await expect(gerberOutput).toMatchCircuitJsonPcbAndGerberSnapshot(
    import.meta.path,
    "rounded-solder-paste-repro",
    circuitJson,
    ["F_Paste", "F_Cu"],
    {
      colors: {
        F_Cu: "#c83434",
        F_Paste: "#34c8c8",
      },
      backgroundColor: "#111111",
    },
  )
})
