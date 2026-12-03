import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import {
  board,
  createLegacyRectPasteFixture,
} from "tests/fixtures/legacy-rect-paste-rotation"
import { regionPoints } from "tests/fixtures/soldermask-opening"

test("explicit paste rotation takes precedence and unmatched rect paste stays unrotated", () => {
  const { hole, paste } = createLegacyRectPasteFixture()
  const exportPaste = (elements: AnyCircuitElement[]) =>
    convertCircuitJsonToGerberCommands(elements, { flip_y_axis: false }).F_Paste

  for (const elements of [
    [board, hole, { ...paste, ccw_rotation: 0 }],
    [board, paste],
  ]) {
    const commands = exportPaste(elements)
    expect(regionPoints(commands)).toEqual([])
    expect(
      commands.filter((command) => command.command_code === "D03"),
    ).toEqual([{ command_code: "D03", x: paste.x, y: paste.y }])
    expect(commands.some((command) => command.command_code === "LR")).toBe(
      false,
    )
  }

  const explicit = {
    ...paste,
    shape: "rotated_rect" as const,
    ccw_rotation: -45,
  }
  expect(regionPoints(exportPaste([board, hole, explicit]))).toEqual(
    regionPoints(exportPaste([board, explicit])),
  )
})
