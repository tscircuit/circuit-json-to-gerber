import { expect, test } from "bun:test"
import { Circuit } from "@tscircuit/core"
import {
  convertCircuitJsonToExcellonDrillCommandLayers,
  convertCircuitJsonToGerberCommands,
  stringifyExcellonDrill,
  stringifyGerberCommandLayers,
} from "src"

test("square mounting hole beside a round drill of the same size", async () => {
  const circuit = new Circuit()
  circuit.add(
    <board width={12} height={6}>
      <hole shape="rect" width={2} height={2} pcbX={-3} />
      <hole shape="circle" diameter={2} pcbX={3} />
    </board>,
  )

  const circuitJson = circuit.getCircuitJson()
  const drills = convertCircuitJsonToExcellonDrillCommandLayers({ circuitJson })
  const gerber = convertCircuitJsonToGerberCommands(circuitJson)
  const edges = gerber.Edge_Cuts

  await expect({
    ...stringifyGerberCommandLayers(gerber),
    "drill_npth.drl": stringifyExcellonDrill(drills["drill_npth.drl"]),
  }).toMatchCircuitJsonPcbAndGerberSnapshot(
    import.meta.path,
    "square-mounting-hole",
    circuitJson,
    ["F_Cu"],
    { gerberLabel: "Edge.Cuts and non-plated drills", panelHeight: 400 },
  )
  console.log(
    await Bun.file(
      `${import.meta.dir}/__snapshots__/square-mounting-hole.snap.svg`,
    ).text(),
  )

  const hits = drills["drill_npth.drl"].filter(
    (c) => c.command_code === "drill_at",
  )
  expect(hits).toEqual([
    { command_code: "drill_at", x: -3, y: 0 },
    { command_code: "drill_at", x: 3, y: 0 },
  ])
  expect(edges.filter((c) => c.command_code === "D02")).toHaveLength(1)
})
