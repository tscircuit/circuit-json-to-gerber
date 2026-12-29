import { expect, test } from "bun:test"
import { convertSoupToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import { stringifyGerberCommandLayers } from "src/gerber/stringify-gerber"
import { getRoundedSolderPasteCircuitJson } from "tests/fixtures/rounded-solder-paste"

// tscircuit/core#4800: paste under rounded pads carries corner_radius, so the
// stencil openings should be rounded like the pads.
test("repro: rounded rect solder paste exports rounded stencil openings", async () => {
  const circuitJson = getRoundedSolderPasteCircuitJson({ layer: "top" })
  const gerberOutput = stringifyGerberCommandLayers(
    convertSoupToGerberCommands(circuitJson),
  )

  await expect(gerberOutput).toMatchCircuitJsonPcbAndGerberSnapshot(
    import.meta.path,
    "rounded-solder-paste-repro",
    circuitJson,
    ["F_Paste", "F_Cu", "F_SilkScreen"],
    {
      circuitJsonLabel: "Input: top paste r 0.28 mm inside pads r 0.4 mm",
      gerberLabel: "Gerber F_Paste: openings should be rounded like the pads",
      colors: {
        F_Cu: "#c83434",
        F_Paste: "#34c8c8",
        F_SilkScreen: "#f2eeda",
      },
      backgroundColor: "#111111",
    },
  )
})
