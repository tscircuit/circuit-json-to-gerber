import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import {
  convertCircuitJsonToGerberCommands,
  stringifyGerberCommandLayers,
} from "src/index"

test("sharp rect SMT pad with explicit corner_radius: 0 keeps rectangular soldermask opening when soldermask_margin > 0", () => {
  const circuitJson: AnyCircuitElement[] = [
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_sharp_rect",
      shape: "rect",
      layer: "top",
      x: 0,
      y: 0,
      width: 2,
      height: 1,
      corner_radius: 0,
      soldermask_margin: 0.1,
    },
  ]

  const layers = stringifyGerberCommandLayers(
    convertCircuitJsonToGerberCommands(circuitJson),
  )
  const maskApertures = layers.F_Mask.split("\n").filter((line) =>
    line.startsWith("%ADD"),
  )

  expect(maskApertures).toEqual(["%ADD10R,2.200000X1.200000*%"])
  expect(layers.F_Mask).not.toContain("ROUNDRECT,")
})

test("SMT pads with is_covered_with_solder_mask: true omit soldermask apertures and region apertures", () => {
  const circuitJson: AnyCircuitElement[] = [
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_covered_rect",
      shape: "rect",
      layer: "top",
      x: 0,
      y: 0,
      width: 2,
      height: 1,
      is_covered_with_solder_mask: true,
      soldermask_margin: -5,
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_covered_rot",
      shape: "rotated_rect",
      layer: "top",
      x: 4,
      y: 0,
      width: 2,
      height: 1,
      ccw_rotation: 45,
      is_covered_with_solder_mask: true,
    },
  ]

  const layers = stringifyGerberCommandLayers(
    convertCircuitJsonToGerberCommands(circuitJson),
  )
  const maskApertures = layers.F_Mask.split("\n").filter((line) =>
    line.startsWith("%ADD"),
  )

  expect(maskApertures).toEqual([])
  expect(layers.F_Mask).not.toContain("D03*")
  expect(layers.F_Mask).not.toContain("G36*")
})

test("negative soldermask_margin leaving non-positive SMT pad or plated hole opening throws instead of emitting invalid Gerber", () => {
  const cases: AnyCircuitElement[] = [
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_bad_circle",
      shape: "circle",
      layer: "top",
      x: 0,
      y: 0,
      radius: 0.5,
      soldermask_margin: -0.6,
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_bad_rect",
      shape: "rect",
      layer: "top",
      x: 0,
      y: 0,
      width: 1,
      height: 0.8,
      soldermask_margin: -0.4,
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_bad_rotated_rect",
      shape: "rotated_rect",
      layer: "top",
      x: 0,
      y: 0,
      width: 1,
      height: 0.8,
      ccw_rotation: 45,
      soldermask_margin: -0.4,
    },
    {
      type: "pcb_smtpad",
      pcb_smtpad_id: "pad_bad_pill",
      shape: "pill",
      layer: "top",
      x: 0,
      y: 0,
      width: 2,
      height: 1,
      radius: 0.5,
      soldermask_margin: -0.5,
    },
    {
      type: "pcb_plated_hole",
      pcb_plated_hole_id: "hole_bad_circle",
      shape: "circle",
      layers: ["top", "bottom"],
      x: 0,
      y: 0,
      outer_diameter: 1.2,
      hole_diameter: 0.6,
      soldermask_margin: -0.6,
    },
    {
      type: "pcb_plated_hole",
      pcb_plated_hole_id: "hole_bad_pill",
      shape: "pill",
      layers: ["top", "bottom"],
      x: 0,
      y: 0,
      outer_width: 2,
      outer_height: 1,
      hole_width: 1.2,
      hole_height: 0.6,
      ccw_rotation: 0,
      soldermask_margin: -0.5,
    },
  ]

  for (const element of cases) {
    const expectedId =
      element.type === "pcb_smtpad"
        ? element.pcb_smtpad_id
        : element.type === "pcb_plated_hole"
          ? element.pcb_plated_hole_id
          : ""
    expect(() => convertCircuitJsonToGerberCommands([element])).toThrow(
      new RegExp(`Invalid soldermask opening.*${expectedId}`),
    )
  }
})
