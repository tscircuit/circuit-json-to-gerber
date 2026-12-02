import { expect, test } from "bun:test"
import { convertSoupToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import { stringifyGerberCommandLayers } from "src/gerber/stringify-gerber"
import { getRoundedSolderPasteCircuitJson } from "tests/fixtures/rounded-solder-paste"

// tscircuit/core#4800: bottom-layer paste under rounded pads should export
// rounded openings on B_Paste too.
test("repro: rounded rect solder paste on the bottom layer exports rounded stencil openings", async () => {
  const circuitJson = getRoundedSolderPasteCircuitJson({ layer: "bottom" })
  const gerberOutput = stringifyGerberCommandLayers(
    convertSoupToGerberCommands(circuitJson),
  )

  await expect(gerberOutput).toMatchCircuitJsonPcbAndGerberSnapshot(
    import.meta.path,
    "rounded-bottom-solder-paste-repro",
    circuitJson,
    ["B_Paste", "B_Cu", "B_SilkScreen"],
    {
      circuitJsonLabel: "Input: bottom paste r 0.28 mm inside pads r 0.4 mm",
      gerberLabel: "Gerber B_Paste: openings should be rounded like the pads",
      circuitJsonPcbSvgOptions: { layer: "bottom" },
      colors: {
        B_Cu: "#c83434",
        B_Paste: "#34c8c8",
        B_SilkScreen: "#f2eeda",
      },
      backgroundColor: "#111111",
    },
  )
})
