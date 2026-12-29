import { expect, test } from "bun:test"
import type { AnyCircuitElement, PcbSolderPaste } from "circuit-json"
import { convertCircuitJsonToGerberFiles } from "src/convert-circuit-json-to-gerber-files"
import { getApertureConfigFromPcbSolderPaste } from "src/gerber/convert-soup-to-gerber-commands/defineAperturesForLayer"

const rectPaste: PcbSolderPaste = {
  type: "pcb_solder_paste",
  pcb_solder_paste_id: "pcb_solder_paste_rect",
  pcb_smtpad_id: "pcb_smtpad_rect",
  layer: "top",
  shape: "rect",
  x: -2,
  y: 0,
  width: 1.4,
  height: 0.8,
  corner_radius: 0.2,
}

const rotatedPaste: PcbSolderPaste = {
  type: "pcb_solder_paste",
  pcb_solder_paste_id: "pcb_solder_paste_rot",
  pcb_smtpad_id: "pcb_smtpad_rot",
  layer: "top",
  shape: "rotated_rect",
  x: 2,
  y: 1,
  width: 1.4,
  height: 0.8,
  corner_radius: 0.2,
  ccw_rotation: 30,
}

const circuitJson: AnyCircuitElement[] = [
  {
    type: "pcb_board",
    pcb_board_id: "pcb_board_0",
    center: { x: 0, y: 0 },
    width: 12,
    height: 10,
    thickness: 1.6,
    num_layers: 2,
    material: "fr4",
  },
  rectPaste,
  rotatedPaste,
]

test("getApertureConfigFromPcbSolderPaste returns ROUNDRECT for rect and rotated_rect with corner_radius", () => {
  const rectAperture = getApertureConfigFromPcbSolderPaste(rectPaste, 0, false)
  const rotatedAperture = getApertureConfigFromPcbSolderPaste(
    rotatedPaste,
    30,
    false,
  )
  const flippedAperture = getApertureConfigFromPcbSolderPaste(
    rotatedPaste,
    30,
    true,
  )
  const sharpAperture = getApertureConfigFromPcbSolderPaste(
    {
      ...rectPaste,
      pcb_solder_paste_id: "sharp_paste",
      corner_radius: undefined,
    },
    0,
    false,
  )

  expect(rectAperture).toMatchObject({
    macro_name: "ROUNDRECT",
    corner_radius: 0.2,
  })
  expect(rotatedAperture).toMatchObject({
    macro_name: "ROUNDRECT",
    corner_radius: 0.2,
  })
  expect(flippedAperture).toMatchObject({
    macro_name: "ROUNDRECT",
    corner_radius: 0.2,
  })
  expect(flippedAperture).not.toEqual(rotatedAperture)
  expect(sharpAperture).toEqual({
    standard_template_code: "R",
    x_size: 1.4,
    y_size: 0.8,
  })

  const gerberFiles = convertCircuitJsonToGerberFiles(circuitJson)
  expect(gerberFiles["F_Paste.gbr"]).toContain("%AMROUNDRECT*")
  expect(gerberFiles["F_Paste.gbr"]).not.toContain("R,1.400000X0.800000")
})
