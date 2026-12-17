import { expect, test } from "bun:test"
import { convertCircuitJsonToGerberFiles } from "src/convert-circuit-json-to-gerber-files"
import {
  makeDrillCircuit,
  makeDrillTrace,
  makeDrillVia,
} from "../fixtures/via-drill-deduplication"

const via = makeDrillVia()
const trace = makeDrillTrace({ outer_diameter: 2, to_layer: "inner1" })
const viaFlash = "X001000000Y001000000D03*"

test("a trace transition uses the physical via's copper pad on both layers", async () => {
  // The 1.2 mm pad clears this track by 0.2 mm. A second flash using
  // the route's stale 2 mm outer diameter would bridge that gap.
  const files = convertCircuitJsonToGerberFiles(
    makeDrillCircuit([
      trace,
      via,
      {
        type: "pcb_trace",
        pcb_trace_id: "neighbor",
        route: [
          { route_type: "wire", x: 1.9, y: -2, width: 0.2, layer: "top" },
          { route_type: "wire", x: 1.9, y: 2, width: 0.2, layer: "top" },
        ],
      },
    ]),
  )

  await expect({
    F_Cu: files["F_Cu.gbr"],
    Edge_Cuts: files["Edge_Cuts.gbr"],
    "drill-L1-L4.drl": files["drill-L1-L4.drl"],
  }).toMatchGerberLayerOverlaySnapshot(
    import.meta.path,
    "via-track-clearance",
    ["F_Cu", "drill-L1-L4.drl"],
  )

  for (const layer of ["F_Cu", "In1_Cu", "In2_Cu", "B_Cu"]) {
    const copper = files[`${layer}.gbr`]!
    expect(copper.match(/D03\*/g)).toHaveLength(1)
    const pad = copper.match(/%ADD(\d+)C,1\.200000\*%/)
    expect(copper).toContain(`D${pad?.[1]}*\n${viaFlash}`)
  }
})

test("identical via and route records produce one flash regardless of order", () => {
  for (const elements of [
    [via, makeDrillTrace()],
    [makeDrillTrace(), via],
  ]) {
    const files = convertCircuitJsonToGerberFiles(makeDrillCircuit(elements))
    for (const layer of ["F_Cu", "B_Cu"]) {
      expect(files[`${layer}.gbr`]!.match(/D03\*/g)).toHaveLength(1)
    }
  }
})

test("a different layer span still needs the route via", () => {
  const files = convertCircuitJsonToGerberFiles(
    makeDrillCircuit([makeDrillVia({ layers: ["inner2", "bottom"] }), trace]),
  )
  for (const layer of ["F_Cu", "In1_Cu", "In2_Cu", "B_Cu"]) {
    expect(files[`${layer}.gbr`]).toContain(viaFlash)
  }
})

test("a missing route drill size still uses the physical via", () => {
  const files = convertCircuitJsonToGerberFiles(
    makeDrillCircuit([via, makeDrillTrace({ hole_diameter: undefined })]),
  )
  expect(files["F_Cu.gbr"]!.match(/D03\*/g)).toHaveLength(1)
})

test("a different drill diameter retains the route pad without overriding the physical mask", () => {
  const files = convertCircuitJsonToGerberFiles(
    makeDrillCircuit([
      makeDrillVia({ tented_on_top: true }),
      makeDrillTrace({ hole_diameter: 0.3, tented_on_top: false }),
    ]),
  )
  expect(files["F_Cu.gbr"]!.match(/D03\*/g)).toHaveLength(2)
  expect(files["F_Mask.gbr"]).not.toContain(viaFlash)
})
