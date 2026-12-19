import { expect, test } from "bun:test"
import type { AnyCircuitElement, LayerRef } from "circuit-json"
import { convertCircuitJsonToGerberFiles } from "src/convert-circuit-json-to-gerber-files"
import {
  convertCircuitJsonToExcellonDrillCommandLayers,
  convertCircuitJsonToExcellonDrillCommands,
  stringifyExcellonDrill,
} from "src/excellon-drill"

type Via = Extract<AnyCircuitElement, { type: "pcb_via" }>

const makeFourLayerCircuit = (
  viaOverrides: Partial<Via>,
  extraElements: AnyCircuitElement[] = [],
): AnyCircuitElement[] => [
  {
    type: "pcb_board",
    pcb_board_id: "board_0",
    center: { x: 0, y: 0 },
    width: 20,
    height: 20,
    num_layers: 4,
    thickness: 1.6,
    material: "fr4",
  } as AnyCircuitElement,
  {
    type: "pcb_via",
    pcb_via_id: "via_0",
    x: 2,
    y: 3,
    hole_diameter: 0.3,
    outer_diameter: 0.6,
    layers: ["top", "inner1"],
    ...viaOverrides,
  },
  ...extraElements,
]

test("explicit topmost_drill_layer and bottommost_drill_layer override connected copper layers", () => {
  const throughViaCircuit = makeFourLayerCircuit({
    layers: ["top", "inner1"],
    topmost_drill_layer: "top",
    bottommost_drill_layer: "bottom",
  })

  const files = convertCircuitJsonToGerberFiles(throughViaCircuit)
  const drillFiles = Object.keys(files).filter((name) => name.endsWith(".drl"))
  expect(drillFiles).toEqual(["drill-L1-L4.drl"])
  expect(files["drill-L1-L4.drl"]).toContain("Plated,1,4,PTH")
  expect(files["drill-L1-L4.drl"]).toContain("X2.0000Y3.0000")

  // Copper pads remain only on the connected layers (top and inner1), not inner2/bottom
  expect(files["F_Cu.gbr"]).toContain("X002000000Y003000000D03*")
  expect(files["In1_Cu.gbr"]).toContain("X002000000Y003000000D03*")
  expect(files["In2_Cu.gbr"]).not.toContain("X002000000Y003000000D03*")
  expect(files["B_Cu.gbr"]).not.toContain("X002000000Y003000000D03*")
})

test("explicit blind and buried drill layer spans work regardless of endpoint order", () => {
  const cases: Array<{
    layers: LayerRef[]
    topmost_drill_layer: LayerRef
    bottommost_drill_layer: LayerRef
    expectedFile: string
    expectedFunction: string
  }> = [
    {
      layers: ["top", "inner1"],
      topmost_drill_layer: "top",
      bottommost_drill_layer: "inner2",
      expectedFile: "drill-L1-L3.drl",
      expectedFunction: "Plated,1,3,PTH",
    },
    {
      layers: ["top", "inner1", "inner2", "bottom"],
      topmost_drill_layer: "inner1",
      bottommost_drill_layer: "inner2",
      expectedFile: "drill-L2-L3.drl",
      expectedFunction: "Plated,2,3,PTH",
    },
    {
      layers: ["top", "inner1"],
      topmost_drill_layer: "inner2",
      bottommost_drill_layer: "top",
      expectedFile: "drill-L1-L3.drl",
      expectedFunction: "Plated,1,3,PTH",
    },
  ]

  for (const c of cases) {
    const drills = convertCircuitJsonToExcellonDrillCommandLayers({
      circuitJson: makeFourLayerCircuit({
        layers: c.layers,
        topmost_drill_layer: c.topmost_drill_layer,
        bottommost_drill_layer: c.bottommost_drill_layer,
      }),
    })
    expect(Object.keys(drills)).toEqual([c.expectedFile])
    const output = stringifyExcellonDrill(drills[c.expectedFile]!)
    expect(output).toContain(c.expectedFunction)
    expect(output.match(/^X2\.0000Y3\.0000$/gm)).toHaveLength(1)
  }
})

test("through_hole: true emits a through-board drill even when layers only lists inner or partial layers", () => {
  for (const layers of [
    ["top", "inner1"],
    ["inner1", "inner2"],
    ["inner2", "bottom"],
  ] as LayerRef[][]) {
    const circuitJson = makeFourLayerCircuit({
      layers,
      through_hole: true,
    })

    const drills = convertCircuitJsonToExcellonDrillCommandLayers({
      circuitJson,
    })
    expect(Object.keys(drills)).toEqual(["drill-L1-L4.drl"])
    const output = stringifyExcellonDrill(drills["drill-L1-L4.drl"]!)
    expect(output).toContain("Plated,1,4,PTH")
    expect(output.match(/^X2\.0000Y3\.0000$/gm)).toHaveLength(1)

    const throughCommands = stringifyExcellonDrill(
      convertCircuitJsonToExcellonDrillCommands({
        circuitJson,
        is_plated: true,
        layer_span: { from_layer: "top", to_layer: "bottom" },
      }),
    )
    const partialCommands = stringifyExcellonDrill(
      convertCircuitJsonToExcellonDrillCommands({
        circuitJson,
        is_plated: true,
        layer_span: { from_layer: layers[0]!, to_layer: layers[1]! },
      }),
    )
    expect(throughCommands).toContain("X2.0000Y3.0000")
    expect(partialCommands).not.toContain("X2.0000Y3.0000")
  }
})

test("single explicit drill layer endpoint combines with fallback endpoints", () => {
  const withBottommostOnly = convertCircuitJsonToExcellonDrillCommandLayers({
    circuitJson: makeFourLayerCircuit({
      layers: ["top", "inner1"],
      bottommost_drill_layer: "bottom",
    }),
  })
  expect(Object.keys(withBottommostOnly)).toEqual(["drill-L1-L4.drl"])

  const withTopmostOnly = convertCircuitJsonToExcellonDrillCommandLayers({
    circuitJson: makeFourLayerCircuit({
      layers: ["inner1", "inner2"],
      topmost_drill_layer: "top",
    }),
  })
  expect(Object.keys(withTopmostOnly)).toEqual(["drill-L1-L3.drl"])
})

test("through_hole: false falls back to physical layers without forcing through-board span", () => {
  const drills = convertCircuitJsonToExcellonDrillCommandLayers({
    circuitJson: makeFourLayerCircuit({
      layers: ["top", "inner1"],
      through_hole: false,
    }),
  })
  expect(Object.keys(drills)).toEqual(["drill-L1-L2.drl"])
  expect(stringifyExcellonDrill(drills["drill-L1-L2.drl"]!)).toContain(
    "Plated,1,2,PTH",
  )
})

test("route via transitions covered by a through_hole or explicit drill span do not emit duplicate drills", () => {
  const trace: AnyCircuitElement = {
    type: "pcb_trace",
    pcb_trace_id: "trace_0",
    route: [
      { route_type: "wire", x: 0, y: 3, width: 0.2, layer: "inner1" },
      {
        route_type: "via",
        x: 2,
        y: 3,
        from_layer: "inner1",
        to_layer: "bottom",
        hole_diameter: 0.3,
        outer_diameter: 0.6,
      },
      { route_type: "wire", x: 5, y: 3, width: 0.2, layer: "bottom" },
    ],
  }

  for (const viaOverrides of [
    { layers: ["top", "inner1"] as LayerRef[], through_hole: true },
    {
      layers: ["top", "inner1"] as LayerRef[],
      topmost_drill_layer: "top" as LayerRef,
      bottommost_drill_layer: "bottom" as LayerRef,
    },
  ]) {
    const drills = convertCircuitJsonToExcellonDrillCommandLayers({
      circuitJson: makeFourLayerCircuit(viaOverrides, [trace]),
    })
    expect(Object.keys(drills)).toEqual(["drill-L1-L4.drl"])
    expect(
      stringifyExcellonDrill(drills["drill-L1-L4.drl"]!).match(
        /^X2\.0000Y3\.0000$/gm,
      ),
    ).toHaveLength(1)
  }
})

test("respects flip_y_axis and higher layer counts with drill layer metadata", () => {
  const sixLayerCircuit: AnyCircuitElement[] = [
    {
      type: "pcb_board",
      pcb_board_id: "board_6l",
      center: { x: 0, y: 0 },
      width: 20,
      height: 20,
      num_layers: 6,
      thickness: 1.6,
      material: "fr4",
    } as AnyCircuitElement,
    {
      type: "pcb_via",
      pcb_via_id: "via_through",
      x: 2,
      y: 3,
      hole_diameter: 0.3,
      outer_diameter: 0.6,
      layers: ["inner1", "inner2"],
      through_hole: true,
    },
    {
      type: "pcb_via",
      pcb_via_id: "via_buried",
      x: 5,
      y: 4,
      hole_diameter: 0.2,
      outer_diameter: 0.45,
      layers: ["inner2", "inner3"],
      topmost_drill_layer: "inner1",
      bottommost_drill_layer: "inner4",
    },
  ]

  const files = convertCircuitJsonToGerberFiles(sixLayerCircuit, {
    flip_y_axis: true,
  })
  const drillFiles = Object.keys(files)
    .filter((name) => name.endsWith(".drl"))
    .sort()
  expect(drillFiles).toEqual(["drill-L1-L6.drl", "drill-L2-L5.drl"])
  expect(files["drill-L1-L6.drl"]).toContain("Plated,1,6,PTH")
  expect(files["drill-L1-L6.drl"]).toContain("X2.0000Y-3.0000")
  expect(files["drill-L2-L5.drl"]).toContain("Plated,2,5,PTH")
  expect(files["drill-L2-L5.drl"]).toContain("X5.0000Y-4.0000")
})
