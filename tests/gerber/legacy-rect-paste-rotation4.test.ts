import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToGerberFiles } from "src/convert-circuit-json-to-gerber-files"
import {
  board,
  createLegacyRectPasteFixture,
} from "tests/fixtures/legacy-rect-paste-rotation"

test("legacy rectangular paste over copper at representative angles", async () => {
  const circuitJson: AnyCircuitElement[] = [board]
  for (const [row, tall] of [false, true].entries()) {
    for (const [column, rotation] of [0, 30, 90, -45].entries()) {
      const { hole, paste } = createLegacyRectPasteFixture({
        rotation,
        width: tall ? 0.77 : 1.68,
        height: tall ? 1.68 : 0.77,
        x: -5.25 + column * 3.5,
        y: 2 - row * 4,
      })
      circuitJson.push(hole, paste)
    }
  }

  // Render raw Gerber; the stackup matcher's LR correction hides this bug.
  const files = convertCircuitJsonToGerberFiles(circuitJson, {
    flip_y_axis: false,
  })
  await expect({
    F_Cu: files["F_Cu.gbr"],
    F_Paste: files["F_Paste.gbr"],
  }).toMatchGerberLayerOverlaySnapshot(
    import.meta.path,
    "legacy-rect-paste-top-normal",
    ["F_Cu", "F_Paste"],
    {
      colors: { F_Cu: "#c99b35", F_Paste: "#b8b8b8" },
      backgroundColor: "#111111",
      width: 960,
    },
  )
})
