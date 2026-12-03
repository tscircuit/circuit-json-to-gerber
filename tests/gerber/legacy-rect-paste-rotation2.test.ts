import { expect, test } from "bun:test"
import { convertCircuitJsonToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import { stringifyGerberCommandLayers } from "src/gerber/stringify-gerber"
import {
  board,
  createLegacyRectPasteFixture,
} from "tests/fixtures/legacy-rect-paste-rotation"
import { regionPoints } from "tests/fixtures/soldermask-opening"

test.failing("bottom rect paste reflects -45-degree rotation", () => {
  const { hole, paste } = createLegacyRectPasteFixture({
    layer: "bottom",
    rotation: -45,
    width: 1.1,
    height: 2.4,
  })
  const commands = convertCircuitJsonToGerberCommands([board, hole, paste], {
    flip_y_axis: true,
  })
  expect(stringifyGerberCommandLayers(commands).B_Paste).not.toContain("%LR")
  expect(
    regionPoints(commands.B_Paste).map(({ x, y }) => [
      Number(x.toFixed(6)),
      Number(y.toFixed(6)),
    ]),
  ).toEqual([
    [1.709619, -0.487437],
    [2.487437, 0.290381],
    [0.790381, 1.987437],
    [0.012563, 1.209619],
    [1.709619, -0.487437],
  ])
})
