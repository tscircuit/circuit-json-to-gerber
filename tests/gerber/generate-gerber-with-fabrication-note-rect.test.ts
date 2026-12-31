import { expect, test } from "bun:test"
import type { AnyCircuitElement, PcbFabricationNoteRect } from "circuit-json"
import { convertCircuitJsonToGerberFiles } from "src/convert-circuit-json-to-gerber-files"
import { getFabRectPoints } from "src/gerber/convert-soup-to-gerber-commands/getFabRectPoints"

const makeFabRect = (
  overrides: Partial<PcbFabricationNoteRect> = {},
): PcbFabricationNoteRect => ({
  type: "pcb_fabrication_note_rect",
  pcb_fabrication_note_rect_id: "fab_rect_1",
  pcb_component_id: "pcb_comp_1",
  center: { x: 0, y: 0 },
  width: 6,
  height: 4,
  layer: "top",
  stroke_width: 0.1,
  ...overrides,
})

test("getFabRectPoints returns 4 sharp corners when corner_radius is unset or <= 0", () => {
  expect(getFabRectPoints(makeFabRect())).toEqual([
    { x: -3, y: -2 },
    { x: 3, y: -2 },
    { x: 3, y: 2 },
    { x: -3, y: 2 },
  ])
  expect(getFabRectPoints(makeFabRect({ corner_radius: 0 }))).toHaveLength(4)
  expect(getFabRectPoints(makeFabRect({ corner_radius: -1 }))).toHaveLength(4)
})

test("getFabRectPoints approximates rounded corners and clamps oversized corner_radius", () => {
  const rounded = getFabRectPoints(makeFabRect({ corner_radius: 1 }))
  expect(rounded.length).toBeGreaterThan(4)
  // No point should sit on a sharp corner (+/-3, +/-2)
  for (const pt of rounded) {
    expect(Math.abs(pt.x)).toBeLessThanOrEqual(3 + 1e-9)
    expect(Math.abs(pt.y)).toBeLessThanOrEqual(2 + 1e-9)
    expect(Math.abs(pt.x) > 2.9 && Math.abs(pt.y) > 1.9).toBe(false)
  }

  // Oversized corner_radius clamps to min(width, height) / 2 = 2 without duplicate adjacent points
  const clamped = getFabRectPoints(makeFabRect({ corner_radius: 99 }))
  expect(clamped.length).toBeGreaterThan(4)
  for (let i = 0; i < clamped.length; i++) {
    const a = clamped[i]!
    const b = clamped[(i + 1) % clamped.length]!
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(1e-9)
    expect(Math.abs(a.x)).toBeLessThanOrEqual(3 + 1e-9)
    expect(Math.abs(a.y)).toBeLessThanOrEqual(2 + 1e-9)
  }
})

test("convertCircuitJsonToGerberFiles exports rounded pcb_fabrication_note_rect for stroked and filled rects", () => {
  const baseBoard: AnyCircuitElement = {
    type: "pcb_board",
    pcb_board_id: "board_1",
    center: { x: 0, y: 0 },
    width: 20,
    height: 20,
    thickness: 1.6,
    num_layers: 2,
    material: "fr4",
  }

  const sharpOutput = convertCircuitJsonToGerberFiles([
    baseBoard,
    makeFabRect({ is_filled: true }),
  ])
  const roundedOutput = convertCircuitJsonToGerberFiles([
    baseBoard,
    makeFabRect({ corner_radius: 1, is_filled: true }),
  ])

  const sharpFab = sharpOutput["F_Fab.gbr"]!
  const roundedFab = roundedOutput["F_Fab.gbr"]!

  expect(roundedFab).toContain("G36*")
  expect(roundedFab).toContain("G37*")
  // Sharp rect plots the exact corner (3.000000, 2.000000); rounded rect must not.
  expect(sharpFab).toContain("X003000000Y002000000")
  expect(roundedFab).not.toContain("X003000000Y002000000")
  // Rounded rect has significantly more plot segments than a 4-corner rect.
  const sharpDraws = (sharpFab.match(/D01\*/g) ?? []).length
  const roundedDraws = (roundedFab.match(/D01\*/g) ?? []).length
  expect(roundedDraws).toBeGreaterThan(sharpDraws * 4)
})
