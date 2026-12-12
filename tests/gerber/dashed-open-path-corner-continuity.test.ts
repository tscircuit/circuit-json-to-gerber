import { expect, test } from "bun:test"
import { convertSoupToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import {
  Board,
  Chip,
  Circuit,
  FabricationNoteRect,
  Footprint,
  SmtPad,
} from "tscircuit"

test("carries dash phase across short segments on dashed fabrication note rectangles", async () => {
  const circuit = new Circuit()
  const board = new Board({
    width: 10,
    height: 10,
    routingDisabled: true,
    schematicDisabled: true,
  })
  const footprint = new Footprint({})
  footprint.add(
    new SmtPad({ shape: "rect", width: 0.5, height: 0.5, portHints: ["pin1"] }),
  )
  footprint.add(
    new FabricationNoteRect({
      pcbX: 0,
      pcbY: 0,
      width: 0.3,
      height: 0.3,
      isStrokeDashed: true,
      isFilled: false,
      strokeWidth: 0.1,
    }),
  )
  const chip = new Chip({ name: "U1" })
  chip.add(footprint)
  board.add(chip)
  circuit.add(board)
  await circuit.renderUntilSettled()

  const fabCommands = convertSoupToGerberCommands(
    circuit.getCircuitJson(),
  ).F_Fab
  let plottedLength = 0
  let penPoint: { x: number; y: number } | null = null

  for (const command of fabCommands) {
    if (command.command_code === "D02") {
      penPoint = { x: command.x, y: command.y }
    } else if (command.command_code === "D01" && penPoint) {
      plottedLength += Math.hypot(
        command.x - penPoint.x,
        command.y - penPoint.y,
      )
      penPoint = { x: command.x, y: command.y }
    }
  }

  expect(plottedLength).toBeCloseTo(0.8, 5)
  expect(plottedLength).toBeLessThan(1.0)
})
