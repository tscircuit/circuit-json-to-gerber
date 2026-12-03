import { expect, test } from "bun:test"
import type { AnyCircuitElement, PcbCutoutPath } from "circuit-json"
import { convertCircuitJsonToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import { extractEdgeCutsLoops } from "tests/fixtures/extract-edge-cuts-loops"

const board: AnyCircuitElement = {
  type: "pcb_board",
  pcb_board_id: "pcb_board_0",
  center: { x: 0, y: 0 },
  width: 40,
  height: 30,
  num_layers: 2,
  thickness: 1.6,
  material: "fr4",
}

test("emits continuous straight path pcb_cutout as a closed CW Edge_Cuts loop", () => {
  const cutout: PcbCutoutPath = {
    type: "pcb_cutout",
    pcb_cutout_id: "path_straight",
    shape: "path",
    route: [
      { x: -5, y: 0 },
      { x: 5, y: 0 },
    ],
    slot_width: 2,
  }
  const cmds = convertCircuitJsonToGerberCommands([board, cutout])
  const loops = extractEdgeCutsLoops(cmds.Edge_Cuts)

  expect(loops).toHaveLength(2)

  const slotLoop = loops[1]!
  const xs = slotLoop.points.map((p) => p.x)
  const ys = slotLoop.points.map((p) => p.y)
  expect(Math.min(...xs)).toBeCloseTo(-5, 5)
  expect(Math.max(...xs)).toBeCloseTo(5, 5)
  expect(Math.min(...ys)).toBeCloseTo(-1, 5)
  expect(Math.max(...ys)).toBeCloseTo(1, 5)
  expect(slotLoop.signedArea).toBeLessThan(0)
})

test("emits rounded corners on path pcb_cutout when slot_corner_radius is set", () => {
  const cutout: PcbCutoutPath = {
    type: "pcb_cutout",
    pcb_cutout_id: "path_rounded",
    shape: "path",
    route: [
      { x: -6, y: 0 },
      { x: 6, y: 0 },
    ],
    slot_width: 2,
    slot_corner_radius: 1,
  }
  const cmds = convertCircuitJsonToGerberCommands([board, cutout])
  const cwArcCommands = cmds.Edge_Cuts.filter(
    (cmd) => cmd.command_code === "G02",
  )
  expect(cwArcCommands).toHaveLength(4)
})

test("emits dashed path pcb_cutout slots according to slot_length and space_between_slots", () => {
  const cutout: PcbCutoutPath = {
    type: "pcb_cutout",
    pcb_cutout_id: "path_dashed",
    shape: "path",
    route: [
      { x: -6, y: 0 },
      { x: 5, y: 0 },
    ],
    slot_width: 1.2,
    slot_length: 3,
    space_between_slots: 2,
  }
  const cmds = convertCircuitJsonToGerberCommands([board, cutout])
  const loops = extractEdgeCutsLoops(cmds.Edge_Cuts)

  expect(loops).toHaveLength(4)

  const slotRanges = loops.slice(1).map((loop) => ({
    minX: Math.min(...loop.points.map((p) => p.x)),
    maxX: Math.max(...loop.points.map((p) => p.x)),
    signedArea: loop.signedArea,
  }))

  expect(slotRanges[0]!.minX).toBeCloseTo(-6, 5)
  expect(slotRanges[0]!.maxX).toBeCloseTo(-3, 5)
  expect(slotRanges[1]!.minX).toBeCloseTo(-1, 5)
  expect(slotRanges[1]!.maxX).toBeCloseTo(2, 5)
  expect(slotRanges[2]!.minX).toBeCloseTo(4, 5)
  expect(slotRanges[2]!.maxX).toBeCloseTo(5, 5)

  for (const slot of slotRanges) {
    expect(slot.signedArea).toBeLessThan(0)
  }
})

test("emits multi-segment bent path pcb_cutout as a single CW closed polygon with and without flip_y_axis", () => {
  const cutout: PcbCutoutPath = {
    type: "pcb_cutout",
    pcb_cutout_id: "path_l_shape",
    shape: "path",
    route: [
      { x: -6, y: -4 },
      { x: 4, y: -4 },
      { x: 4, y: 6 },
    ],
    slot_width: 2,
  }

  for (const flip_y_axis of [false, true]) {
    const cmds = convertCircuitJsonToGerberCommands([board, cutout], {
      flip_y_axis,
    })
    const loops = extractEdgeCutsLoops(cmds.Edge_Cuts)
    expect(loops).toHaveLength(2)

    const bentLoop = loops[1]!
    const xs = bentLoop.points.map((p) => p.x)
    const ys = bentLoop.points.map((p) => p.y)
    expect(Math.min(...xs)).toBeCloseTo(-6, 5)
    expect(Math.max(...xs)).toBeCloseTo(5, 5)
    if (!flip_y_axis) {
      expect(Math.min(...ys)).toBeCloseTo(-5, 5)
      expect(Math.max(...ys)).toBeCloseTo(6, 5)
    } else {
      expect(Math.min(...ys)).toBeCloseTo(-6, 5)
      expect(Math.max(...ys)).toBeCloseTo(5, 5)
    }
    expect(bentLoop.signedArea).toBeLessThan(0)
  }
})

test("merges edge-notching path pcb_cutout slots into the board outline without double emission", () => {
  const cutout: PcbCutoutPath = {
    type: "pcb_cutout",
    pcb_cutout_id: "path_edge_notch",
    shape: "path",
    route: [
      { x: 8, y: 0 },
      { x: 22, y: 0 },
    ],
    slot_width: 2,
    slot_length: 6,
    space_between_slots: 2,
  }
  const cmds = convertCircuitJsonToGerberCommands([board, cutout])
  const loops = extractEdgeCutsLoops(cmds.Edge_Cuts)

  expect(loops).toHaveLength(2)
  expect(loops[0]!.points.length).toBeGreaterThan(5)

  const internalDash = loops[1]!
  const xs = internalDash.points.map((p) => p.x)
  expect(Math.min(...xs)).toBeCloseTo(8, 5)
  expect(Math.max(...xs)).toBeCloseTo(14, 5)
})

test("ignores degenerate path pcb_cutout without emitting dangling aperture commands", () => {
  const boardOnly = convertCircuitJsonToGerberCommands([board])
  const withDegenerate = convertCircuitJsonToGerberCommands([
    board,
    {
      type: "pcb_cutout",
      pcb_cutout_id: "path_single_point",
      shape: "path",
      route: [{ x: 0, y: 0 }],
      slot_width: 2,
    } as PcbCutoutPath,
    {
      type: "pcb_cutout",
      pcb_cutout_id: "path_zero_width",
      shape: "path",
      route: [
        { x: -2, y: 0 },
        { x: 2, y: 0 },
      ],
      slot_width: 0,
    } as PcbCutoutPath,
  ])

  expect(withDegenerate.Edge_Cuts).toEqual(boardOnly.Edge_Cuts)
})
