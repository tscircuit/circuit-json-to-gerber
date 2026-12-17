import { expect, test } from "bun:test"
import type { AnyCircuitElement, PcbSolderPaste } from "circuit-json"
import { convertSoupToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import { getSolderPasteRotation } from "src/gerber/convert-soup-to-gerber-commands/getSolderPasteRotation"
import { stringifyGerberCommandLayers } from "src/gerber/stringify-gerber"

test("solder paste inherits rect_ccw_rotation from rectangular plated holes and ccw_rotation from linked SMT pads", () => {
  const rectPlatedHole: AnyCircuitElement = {
    type: "pcb_plated_hole",
    pcb_plated_hole_id: "ph_rect_rot",
    shape: "circular_hole_with_rect_pad",
    hole_shape: "circle",
    pad_shape: "rect",
    x: 2,
    y: 3,
    hole_offset_x: 0,
    hole_offset_y: 0,
    hole_diameter: 0.8,
    rect_pad_width: 1.6,
    rect_pad_height: 2.4,
    rect_ccw_rotation: 45,
    layers: ["top", "bottom"],
  }
  const rectPaste: PcbSolderPaste = {
    type: "pcb_solder_paste",
    pcb_solder_paste_id: "sp_rect",
    shape: "rect",
    layer: "top",
    x: 2,
    y: 3,
    width: 1.6,
    height: 2.4,
  }

  expect(getSolderPasteRotation(rectPaste, [rectPlatedHole])).toBe(45)

  const topPasteGerber = stringifyGerberCommandLayers(
    convertSoupToGerberCommands([rectPlatedHole, rectPaste]),
  ).F_Paste
  expect(topPasteGerber).toContain("%LR45*%")
  expect(topPasteGerber).toContain("X002000000Y003000000D03*")
  expect(topPasteGerber).toContain("%LR0*%")

  const rotatedSmtPad: AnyCircuitElement = {
    type: "pcb_smtpad",
    pcb_smtpad_id: "smt_rot_pill",
    shape: "rotated_pill",
    layer: "top",
    x: 5,
    y: 6,
    width: 0.5,
    height: 1.2,
    radius: 0.25,
    ccw_rotation: 30,
  }
  expect(
    getSolderPasteRotation(
      { ...rectPaste, pcb_smtpad_id: "smt_rot_pill", x: 5, y: 6 },
      [rotatedSmtPad],
    ),
  ).toBe(30)
})
