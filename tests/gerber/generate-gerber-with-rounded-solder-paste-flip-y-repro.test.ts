import { expect, test } from "bun:test"
import { convertSoupToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import { stringifyGerberCommandLayers } from "src/gerber/stringify-gerber"
import { getRoundedSolderPasteCircuitJson } from "tests/fixtures/rounded-solder-paste"

// tscircuit/core#4800: with flip_y_axis the Gerber is mirrored top to bottom,
// so the rotated opening must mirror too and stay rounded.
test("repro: rounded rect solder paste stays rounded with flip_y_axis", async () => {
  const circuitJson = getRoundedSolderPasteCircuitJson({ layer: "top" })
  const gerberOutput = stringifyGerberCommandLayers(
    convertSoupToGerberCommands(circuitJson, { flip_y_axis: true }),
  )

  await expect(gerberOutput).toMatchCircuitJsonPcbAndGerberSnapshot(
    import.meta.path,
    "rounded-solder-paste-flip-y-repro",
    circuitJson,
    ["F_Paste", "F_Cu", "F_SilkScreen"],
    {
      circuitJsonLabel: "Input: top paste r 0.28 mm, rotated pad at 30 deg",
      gerberLabel:
        "Gerber with flip_y_axis: mirrored, rotated pad at -30 deg, paste rounded",
      colors: {
        F_Cu: "#c83434",
        F_Paste: "#34c8c8",
        F_SilkScreen: "#f2eeda",
      },
      backgroundColor: "#111111",
    },
  )
})
