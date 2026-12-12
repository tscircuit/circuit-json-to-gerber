import { expect, test } from "bun:test"
import { Circuit } from "@tscircuit/core"
import {
  convertCircuitJsonToExcellonDrillCommandLayers,
  convertCircuitJsonToGerberCommands,
} from "src"

test("square mounting hole beside a round drill of the same size", () => {
  const circuit = new Circuit()
  circuit.add(
    <board width={12} height={6}>
      <hole shape="rect" width={2} height={2} pcbX={-3} />
      <hole shape="circle" diameter={2} pcbX={3} />
    </board>,
  )

  const circuitJson = circuit.getCircuitJson()
  const drills = convertCircuitJsonToExcellonDrillCommandLayers({ circuitJson })
  const edges = convertCircuitJsonToGerberCommands(circuitJson).Edge_Cuts

  const hits = drills["drill_npth.drl"].filter(
    (c) => c.command_code === "drill_at",
  )
  expect(hits).toEqual([{ command_code: "drill_at", x: 3, y: 0 }])

  const square = edges.filter(
    (c) =>
      (c.command_code === "D02" || c.command_code === "D01") &&
      c.x > -6 &&
      c.x < 0,
  )
  expect(square).toEqual([
    { command_code: "D02", x: -4, y: 1 },
    { command_code: "D01", x: -2, y: 1 },
    { command_code: "D01", x: -2, y: -1 },
    { command_code: "D01", x: -4, y: -1 },
    { command_code: "D01", x: -4, y: 1 },
  ])
})
