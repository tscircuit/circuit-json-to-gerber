import { expect, test } from "bun:test"
import { convertCircuitJsonToGerberFiles } from "src/convert-circuit-json-to-gerber-files"
import {
  duplicateViaDrillFixture,
  makeDrillCircuit,
  makeDrillTrace,
  makeDrillVia,
} from "../fixtures/via-drill-deduplication"

test("Gerber file export emits one operation per physical via", () => {
  const files = convertCircuitJsonToGerberFiles(duplicateViaDrillFixture)
  expect(Object.keys(files).filter((name) => name.endsWith(".drl"))).toEqual([
    "drill-L1-L2.drl",
    "drill-L1-L4.drl",
    "drill-L2-L3.drl",
  ])

  expect(files["drill-L1-L2.drl"]).toContain("Plated,1,2,PTH")
  expect(files["drill-L1-L2.drl"]).toContain("\nT10\nX6.0000Y1.0000\nM30")

  expect(files["drill-L1-L4.drl"]).toContain("Plated,1,4,PTH")
  expect(files["drill-L1-L4.drl"]).toContain(
    "\nT10\nX-6.0000Y1.0000\nX-3.0000Y1.0000\nX0.0000Y1.0000\nM30",
  )

  expect(files["drill-L2-L3.drl"]).toContain("Plated,2,3,PTH")
  expect(files["drill-L2-L3.drl"]).toContain("\nT10\nX3.0000Y1.0000\nM30")

  for (const name of ["drill-L1-L2.drl", "drill-L1-L4.drl", "drill-L2-L3.drl"])
    expect(files[name]).toContain("T10C0.600000")
})

test("roundoff between a physical via and trace vias does not add drill hits or blind spans", () => {
  const files = convertCircuitJsonToGerberFiles(
    makeDrillCircuit([
      makeDrillTrace({ x: 0.1 + 0.2, to_layer: "inner1" }, "partial"),
      makeDrillVia({ x: 0.3 }),
      makeDrillTrace({ x: 0.3, hole_diameter: 0.2 + 0.4 }, "full"),
    ]),
  )

  expect(files["drill-L1-L2.drl"]).toBeUndefined()
  expect(files["drill-L1-L4.drl"]).toContain("\nT10\nX0.3000Y1.0000\nM30")
})

test("vias on opposite sides of a coordinate or tool rounding boundary stay distinct", () => {
  const files = convertCircuitJsonToGerberFiles(
    makeDrillCircuit([
      makeDrillVia({ y: 1.000049, hole_diameter: 0.60000049 }),
      makeDrillTrace({ y: 1.000051, hole_diameter: 0.60000049 }, "position"),
      makeDrillTrace({ y: 1.000049, hole_diameter: 0.60000051 }, "diameter"),
    ]),
  )
  expect(files["drill-L1-L4.drl"]).toContain(
    "\nT10\nX1.0000Y1.0000\nX1.0000Y1.0001\nT11\nX1.0000Y1.0000\nM30",
  )
})
