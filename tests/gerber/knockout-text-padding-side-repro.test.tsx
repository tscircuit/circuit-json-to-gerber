import { expect, test } from "bun:test"
import { Circuit } from "@tscircuit/core"
import {
  convertCircuitJsonToGerberCommands,
  stringifyGerberCommandLayers,
} from "src"

test("repro: top and bottom padding of knockout text trade places", async () => {
  const circuit = new Circuit()
  circuit.add(
    <board width={10} height={6}>
      <silkscreentext
        text="TEXT"
        isKnockout
        knockoutPaddingLeft={0.2}
        knockoutPaddingRight={0.2}
        knockoutPaddingTop={1.5}
        knockoutPaddingBottom={0.2}
      />
    </board>,
  )
  const circuitJson = circuit.getCircuitJson()
  const gerber = convertCircuitJsonToGerberCommands(circuitJson)

  await expect(
    stringifyGerberCommandLayers(gerber),
  ).toMatchCircuitJsonPcbAndGerberSnapshot(
    import.meta.path,
    "knockout-text-padding-side",
    circuitJson,
    ["F_SilkScreen"],
    { panelWidth: 500, panelHeight: 300 },
  )

  const ys = gerber.F_SilkScreen.filter(
    (c) => c.command_code === "D01" || c.command_code === "D02",
  ).map((c) => c.y)

  // The capitals are 0.7mm tall and centered on y = 0, so the box should reach
  // from -0.35 - 0.2 (bottom padding) to 0.35 + 1.5 (top padding).
  // BUG: it reaches from -1.85 to 0.55. Expected -0.55 to 1.85.
  expect(Math.min(...ys)).toBeCloseTo(-1.85)
  expect(Math.max(...ys)).toBeCloseTo(0.55)
})
