import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import { stringifyGerberCommandLayers } from "src/gerber/stringify-gerber"

const board: AnyCircuitElement = {
  type: "pcb_board",
  pcb_board_id: "board_0",
  center: { x: 0, y: 0 },
  width: 20,
  height: 20,
  thickness: 1.6,
  num_layers: 2,
  material: "fr4",
}

test("filled silkscreen shape with disabled or zero-width stroke never emits zero-diameter or unused stroke apertures", () => {
  const cases: Array<Record<string, unknown>> = [
    { is_filled: true, has_stroke: false, stroke_width: 0 },
    { is_filled: true, stroke_width: 0 },
    { is_filled: true, has_stroke: false, stroke_width: 0.25 },
  ]

  for (const overrides of cases) {
    const layers = stringifyGerberCommandLayers(
      convertCircuitJsonToGerberCommands([
        board,
        {
          type: "pcb_silkscreen_rect",
          pcb_silkscreen_rect_id: "sr_filled",
          pcb_component_id: "c0",
          layer: "top",
          center: { x: 0, y: 0 },
          width: 4,
          height: 2,
          ...overrides,
        } as AnyCircuitElement,
      ]),
    )

    expect(layers.F_SilkScreen).toContain("G36*")
    expect(layers.F_SilkScreen).toContain("G37*")
    expect(layers.F_SilkScreen).not.toContain("C,0.000000*")
    expect(layers.F_SilkScreen).not.toContain("C,0.250000*")

    for (const [layerName, gbr] of Object.entries(layers)) {
      expect(
        gbr,
        `${layerName} should not define zero-diameter aperture`,
      ).not.toContain("C,0.000000*")
      if (layerName !== "F_SilkScreen") {
        expect(
          gbr,
          `${layerName} should not receive top silkscreen apertures`,
        ).not.toContain("C,0.250000*")
      }
    }
  }
})

test("silkscreen shape apertures stay scoped to their own silkscreen layer", () => {
  const layers = stringifyGerberCommandLayers(
    convertCircuitJsonToGerberCommands([
      board,
      {
        type: "pcb_silkscreen_circle",
        pcb_silkscreen_circle_id: "sc_bot",
        pcb_component_id: "c0",
        layer: "bottom",
        center: { x: 0, y: 0 },
        radius: 1.5,
        stroke_width: 0.37,
      } as AnyCircuitElement,
    ]),
  )

  expect(layers.B_SilkScreen).toContain("C,0.370000*")
  expect(layers.F_SilkScreen).not.toContain("C,0.370000*")
  expect(layers.F_Cu).not.toContain("C,0.370000*")
  expect(layers.B_Cu).not.toContain("C,0.370000*")
  expect(layers.F_Mask).not.toContain("C,0.370000*")
  expect(layers.B_Mask).not.toContain("C,0.370000*")
})

test("filled pcb_fabrication_note_rect with zero stroke_width omits zero-diameter stroke aperture", () => {
  const layers = stringifyGerberCommandLayers(
    convertCircuitJsonToGerberCommands([
      board,
      {
        type: "pcb_fabrication_note_rect",
        pcb_fabrication_note_rect_id: "fab_rect_filled",
        pcb_component_id: "c0",
        layer: "top",
        center: { x: 0, y: 0 },
        width: 4,
        height: 2,
        is_filled: true,
        stroke_width: 0,
      } as AnyCircuitElement,
    ]),
  )

  expect(layers.F_Fab).toContain("G36*")
  expect(layers.F_Fab).toContain("G37*")
  expect(layers.F_Fab).not.toContain("C,0.000000*")
})
