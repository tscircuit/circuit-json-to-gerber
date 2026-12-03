import { expect, test } from "bun:test"
import { convertCircuitJsonToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import { stringifyGerberCommandLayers } from "src/gerber/stringify-gerber"
import {
  board,
  createLegacyRectPasteFixture,
} from "tests/fixtures/legacy-rect-paste-rotation"
import { regionPoints } from "tests/fixtures/soldermask-opening"

test.failing("legacy rect paste inherits 30-degree rotation", () => {
  const { hole, paste } = createLegacyRectPasteFixture()
  const commands = convertCircuitJsonToGerberCommands([board, hole, paste], {
    flip_y_axis: false,
  })
  expect(stringifyGerberCommandLayers(commands).F_Paste).not.toContain("%LR")
  expect(
    regionPoints(commands.F_Paste).map(({ x, y }) => [
      Number(x.toFixed(6)),
      Number(y.toFixed(6)),
    ]),
  ).toEqual([
    [-0.06423, -0.873686],
    [2.01423, 0.326314],
    [2.56423, -0.626314],
    [0.48577, -1.826314],
    [-0.06423, -0.873686],
  ])
})
