import { expect, test } from "bun:test"
import type { AnyCircuitElement, PcbCopperPour } from "circuit-json"
import { convertCircuitJsonToExcellonDrillCommandLayers } from "src/excellon-drill"
import { convertCircuitJsonToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import { stringifyGerberCommandLayers } from "src/gerber/stringify-gerber"

const circuitJson: AnyCircuitElement[] = [
  {
    type: "pcb_board",
    pcb_board_id: "rect_npth_clearance_board",
    center: { x: 0, y: 0 },
    width: 16,
    height: 8,
    material: "fr4",
    num_layers: 4,
    thickness: 1.6,
  },
  {
    type: "pcb_copper_pour",
    pcb_copper_pour_id: "top_ground_pour",
    layer: "top",
    shape: "rect",
    source_net_id: "gnd",
    center: { x: 0, y: 0 },
    width: 15,
    height: 7,
    rotation: 0,
  } as PcbCopperPour,
  {
    type: "pcb_copper_pour",
    pcb_copper_pour_id: "inner_ground_pour",
    layer: "inner1",
    shape: "rect",
    source_net_id: "gnd",
    center: { x: 0, y: 0 },
    width: 15,
    height: 7,
    rotation: 0,
  } as PcbCopperPour,
  {
    type: "pcb_hole",
    pcb_hole_id: "rect_hole_with_margin",
    hole_shape: "rect",
    hole_width: 2.4,
    hole_height: 1.4,
    x: -4.5,
    y: 0,
    soldermask_margin: 0.2,
    is_covered_with_solder_mask: false,
  },
  {
    type: "pcb_hole",
    pcb_hole_id: "square_legacy_hole",
    hole_shape: "square",
    hole_diameter: 2,
    x: 0,
    y: 0,
    is_covered_with_solder_mask: false,
  },
  {
    type: "pcb_hole",
    pcb_hole_id: "covered_rect_hole",
    hole_shape: "rect",
    hole_width: 1.6,
    hole_height: 1.2,
    x: 4.5,
    y: 1.6,
    is_covered_with_solder_mask: true,
  },
  {
    type: "pcb_hole",
    pcb_hole_id: "rotated_rect_hole",
    hole_shape: "rotated_rect",
    hole_width: 2,
    hole_height: 1,
    ccw_rotation: 30,
    x: 4.5,
    y: -1.6,
    soldermask_margin: 0.1,
    is_covered_with_solder_mask: false,
  } as unknown as AnyCircuitElement,
]

test("rectangular and square non-plated holes emit copper-pour and soldermask clearances without drill hits", async () => {
  const warnings: string[] = []
  const originalWarn = console.warn
  console.warn = (...args: unknown[]) => {
    warnings.push(args.map(String).join(" "))
  }
  let gerberLayers: ReturnType<typeof convertCircuitJsonToGerberCommands>
  try {
    gerberLayers = convertCircuitJsonToGerberCommands(circuitJson)
  } finally {
    console.warn = originalWarn
  }

  expect(warnings).toEqual([])

  const gerberOutput = stringifyGerberCommandLayers(gerberLayers)
  const drillLayers = convertCircuitJsonToExcellonDrillCommandLayers({
    circuitJson,
  })
  expect(drillLayers["drill_npth.drl"]).toBeUndefined()

  // All 4 rectangular/square holes are cleared from both top and inner1 copper pours
  const topClearCount = gerberLayers.F_Cu.filter(
    (cmd) => cmd.command_code === "LP" && cmd.polarity === "C",
  ).length
  const innerClearCount = gerberLayers.In1_Cu.filter(
    (cmd) => cmd.command_code === "LP" && cmd.polarity === "C",
  ).length
  expect(topClearCount).toBe(4)
  expect(innerClearCount).toBe(4)
  expect(gerberOutput.F_Cu).toContain("%ADD10R,2.400000X1.400000*%")
  expect(gerberOutput.F_Cu).toContain("%ADD11R,2.000000X2.000000*%")
  expect(gerberOutput.F_Cu).toContain("%ADD12R,1.600000X1.200000*%")

  // Uncovered rect (expanded by 2 * 0.2mm margin), square (2.0 x 2.0), and rotated_rect region
  // open F_Mask and B_Mask, while covered_rect_hole omits soldermask openings.
  expect(gerberOutput.F_Mask).toContain("%ADD10R,2.800000X1.800000*%")
  expect(gerberOutput.F_Mask).toContain("%ADD11R,2.000000X2.000000*%")
  expect(gerberOutput.F_Mask).not.toContain("1.600000X1.200000")
  expect(gerberOutput.B_Mask).toContain("%ADD10R,2.800000X1.800000*%")
  expect(gerberOutput.B_Mask).toContain("%ADD11R,2.000000X2.000000*%")
  expect(
    gerberLayers.F_Mask.filter((cmd) => cmd.command_code === "G36").length,
  ).toBe(1)

  // Rotated rectangular hole is also routed as a 4-edge closed loop on Edge.Cuts
  const edgeMoveCount = gerberLayers.Edge_Cuts.filter(
    (cmd) => cmd.command_code === "D02",
  ).length
  expect(edgeMoveCount).toBe(5) // 1 outer board outline + 4 internal rectangular hole loops

  await expect(gerberOutput).toMatchGerberLayerOverlaySnapshot(
    import.meta.path,
    "rect-npth-clearances",
    ["F_Cu", "F_Mask", "Edge_Cuts"],
  )

  // No plated or round non-plated drills exist, so no Excellon drill file is emitted
  expect(Object.keys(drillLayers)).toHaveLength(0)
})

test("a collapsed mask opening still clears bottom copper and restores dark polarity", () => {
  const layers = convertCircuitJsonToGerberCommands([
    circuitJson[0],
    { ...circuitJson[1], layer: "bottom" } as PcbCopperPour,
    {
      type: "pcb_hole",
      pcb_hole_id: "collapsed_mask",
      hole_shape: "rect",
      hole_width: 2,
      hole_height: 1,
      soldermask_margin: -0.5,
      x: 1,
      y: 2,
    },
  ])
  for (const mask of [layers.F_Mask, layers.B_Mask]) {
    expect(
      mask.filter(
        (cmd) => cmd.command_code === "D03" || cmd.command_code === "G36",
      ),
    ).toHaveLength(0)
  }
  expect(
    layers.B_Cu.filter(
      (cmd) => cmd.command_code === "LP" || cmd.command_code === "D03",
    ),
  ).toMatchObject([
    { command_code: "LP", polarity: "D" },
    { command_code: "LP", polarity: "C" },
    { command_code: "D03", x: 1, y: 2 },
    { command_code: "LP", polarity: "D" },
  ])
})
