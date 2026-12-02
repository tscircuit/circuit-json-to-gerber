import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToGerberFiles } from "src/convert-circuit-json-to-gerber-files"
import { getSilkscreenShapeStroke } from "src/gerber/convert-soup-to-gerber-commands/getSilkscreenShapeStroke"

test("pcb_silkscreen_pill honors ccw_rotation in stroke geometry and Gerber output", () => {
  const board: AnyCircuitElement = {
    type: "pcb_board",
    pcb_board_id: "board_1",
    center: { x: 2, y: 3 },
    width: 20,
    height: 20,
    thickness: 1.6,
    num_layers: 2,
    material: "fr4",
  }
  const rotatedPill: AnyCircuitElement = {
    type: "pcb_silkscreen_pill",
    pcb_silkscreen_pill_id: "pill_90",
    pcb_component_id: "comp_1",
    layer: "top",
    center: { x: 2, y: 3 },
    width: 6,
    height: 2,
    ccw_rotation: 90,
  }

  const stroke = getSilkscreenShapeStroke(rotatedPill)
  const xs = (stroke?.route ?? []).map((point) => point.x)
  const ys = (stroke?.route ?? []).map((point) => point.y)

  expect(Math.min(...xs)).toBeCloseTo(1, 6)
  expect(Math.max(...xs)).toBeCloseTo(3, 6)
  expect(Math.min(...ys)).toBeCloseTo(0, 6)
  expect(Math.max(...ys)).toBeCloseTo(6, 6)

  const files = convertCircuitJsonToGerberFiles([board, rotatedPill])
  const topSilkscreen = files["F_SilkScreen.gbr"] ?? ""
  expect(topSilkscreen).toContain("X003000000Y005000000")
  expect(topSilkscreen).toContain("X001000000Y001000000")
  expect(topSilkscreen).not.toContain("X005000000")
})
