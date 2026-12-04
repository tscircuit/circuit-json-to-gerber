import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToGerberFiles } from "src"
import { convertSoupToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"

const board: AnyCircuitElement = {
  type: "pcb_board",
  pcb_board_id: "board_0",
  center: { x: 0, y: 0 },
  width: 20,
  height: 10,
  thickness: 1.6,
  num_layers: 2,
  material: "fr4",
}

const getFirstRegionBounds = (
  commands: ReturnType<typeof convertSoupToGerberCommands>["F_Cu"],
) => {
  const startIdx = commands.findIndex((cmd) => cmd.command_code === "G36")
  const endIdx = commands.findIndex(
    (cmd, idx) => idx > startIdx && cmd.command_code === "G37",
  )
  expect(startIdx).toBeGreaterThan(-1)
  expect(endIdx).toBeGreaterThan(startIdx)

  const coords = commands
    .slice(startIdx + 1, endIdx)
    .filter(
      (cmd): cmd is Extract<typeof cmd, { x: number; y: number }> =>
        "x" in cmd && "y" in cmd,
    )
  const xs = coords.map((c) => c.x)
  const ys = coords.map((c) => c.y)
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
    coords,
  }
}

test("partial knockout_padding defaults omitted sides without emitting NaN coordinates", () => {
  const circuitJson: AnyCircuitElement[] = [
    board,
    {
      type: "pcb_copper_text",
      pcb_copper_text_id: "copper_ko_partial",
      pcb_component_id: "comp_0",
      text: "REV1",
      font: "tscircuit2024",
      font_size: 1,
      layer: "top",
      anchor_position: { x: 0, y: 0 },
      anchor_alignment: "center",
      is_knockout: true,
      knockout_padding: { left: 0.5, top: 0.6 },
    } as AnyCircuitElement,
    {
      type: "pcb_silkscreen_text",
      pcb_silkscreen_text_id: "silk_ko_partial",
      pcb_component_id: "comp_0",
      text: "U1",
      font: "tscircuit2024",
      font_size: 1,
      layer: "top",
      anchor_position: { x: 0, y: 3 },
      anchor_alignment: "center",
      is_knockout: true,
      knockout_padding: { right: 0.4 },
    } as AnyCircuitElement,
  ]

  const files = convertCircuitJsonToGerberFiles(circuitJson)
  expect(files["F_Cu.gbr"]).not.toContain("NaN")
  expect(files["F_SilkScreen.gbr"]).not.toContain("NaN")

  const cmds = convertSoupToGerberCommands(circuitJson)
  const copperBounds = getFirstRegionBounds(cmds.F_Cu)
  const silkBounds = getFirstRegionBounds(cmds.F_SilkScreen)
  for (const pt of [...copperBounds.coords, ...silkBounds.coords]) {
    expect(Number.isFinite(pt.x)).toBe(true)
    expect(Number.isFinite(pt.y)).toBe(true)
  }
})

test("asymmetric knockout_padding applies top above (+Y) and bottom below (-Y) the text", () => {
  const fontSize = 1
  const capHeight = fontSize * 0.7 // CAP_HEIGHT_SCALE
  const topPad = 1.0
  const bottomPad = 0.1

  const circuitJson: AnyCircuitElement[] = [
    board,
    {
      type: "pcb_copper_text",
      pcb_copper_text_id: "copper_ko_asym",
      pcb_component_id: "comp_0",
      text: "T",
      font: "tscircuit2024",
      font_size: fontSize,
      layer: "top",
      anchor_position: { x: 0, y: 0 },
      anchor_alignment: "center",
      is_knockout: true,
      knockout_padding: {
        left: 0.2,
        right: 0.2,
        top: topPad,
        bottom: bottomPad,
      },
    } as AnyCircuitElement,
  ]

  // For center alignment at y = 0, text spans [-capHeight/2, +capHeight/2].
  // Top padding extends +Y above the text; bottom padding extends -Y below.
  const cmds = convertSoupToGerberCommands(circuitJson)
  const bounds = getFirstRegionBounds(cmds.F_Cu)
  expect(bounds.maxY).toBeCloseTo(capHeight / 2 + topPad, 5)
  expect(bounds.minY).toBeCloseTo(-capHeight / 2 - bottomPad, 5)

  // Under flip_y_axis, Y is negated so top padding maps to -Y and bottom to +Y.
  const flippedCmds = convertSoupToGerberCommands(circuitJson, {
    flip_y_axis: true,
  })
  const flippedBounds = getFirstRegionBounds(flippedCmds.F_Cu)
  expect(flippedBounds.minY).toBeCloseTo(-(capHeight / 2 + topPad), 5)
  expect(flippedBounds.maxY).toBeCloseTo(capHeight / 2 + bottomPad, 5)
})
