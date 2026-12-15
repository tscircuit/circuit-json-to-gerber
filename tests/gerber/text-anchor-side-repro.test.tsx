import { expect, test } from "bun:test"
import { Circuit } from "@tscircuit/core"
import {
  convertCircuitJsonToGerberCommands,
  stringifyGerberCommandLayers,
} from "src"

test("silkscreen text is on the same side of its anchor as in the PCB view", async () => {
  const circuit = new Circuit()
  circuit.add(
    <board width={32} height={20}>
      {/* Every anchor is on one of these lines */}
      <silkscreenline x1={0} y1={-9} x2={0} y2={9} strokeWidth={0.1} />
      <silkscreenline x1={-15} y1={0} x2={15} y2={0} strokeWidth={0.1} />

      <silkscreentext text="top_left" anchorAlignment="top_left" />
      <silkscreentext text="top_right" anchorAlignment="top_right" />
      <silkscreentext text="bottom_left" anchorAlignment="bottom_left" />
      <silkscreentext text="bottom_right" anchorAlignment="bottom_right" />
      <silkscreentext
        text="center_left"
        anchorAlignment="center_left"
        pcbY={7}
      />
      <silkscreentext
        text="center_right"
        anchorAlignment="center_right"
        pcbY={5}
      />
      <silkscreentext
        text="rotated"
        anchorAlignment="center_left"
        pcbX={14}
        pcbRotation={90}
      />
      <silkscreentext
        text="bottom layer"
        anchorAlignment="top_left"
        pcbY={-5}
        layer="bottom"
      />
    </board>,
  )
  const circuitJson = circuit.getCircuitJson()

  await expect(
    stringifyGerberCommandLayers(
      convertCircuitJsonToGerberCommands(circuitJson),
    ),
  ).toMatchCircuitJsonPcbAndGerberSnapshot(
    import.meta.path,
    "text-anchor-side",
    circuitJson,
    ["F_SilkScreen", "B_SilkScreen"],
  )
})
