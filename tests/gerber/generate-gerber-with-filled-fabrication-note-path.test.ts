import { expect, test } from "bun:test"
import type { AnyCircuitElement, PcbBoard } from "circuit-json"
import { convertCircuitJsonToGerberFiles } from "src"

const board: PcbBoard = {
  type: "pcb_board",
  pcb_board_id: "pcb_board_0",
  center: { x: 0, y: 0 },
  width: 20,
  height: 10,
  num_layers: 2,
  thickness: 1.6,
  material: "fr4",
}

const getApertureDefs = (gerber: string) =>
  gerber.match(/^%ADD\d+[^*]+\*%$/gm) ?? []

const getRegionBlocks = (gerber: string) =>
  gerber.match(/G36\*[\s\S]*?G37\*/g) ?? []

const getOutsideRegionDrawOps = (gerber: string) => {
  const withoutRegions = gerber.replace(/G36\*[\s\S]*?G37\*/g, "")
  return withoutRegions.match(/^X-?\d+Y-?\d+D0[123]\*$/gm) ?? []
}

test("fill-only pcb_fabrication_note_path emits a closed Gerber region without zero-diameter stroke apertures", () => {
  const circuitJson: AnyCircuitElement[] = [
    board,
    {
      type: "pcb_fabrication_note_path",
      pcb_fabrication_note_path_id: "fab_polarity_triangle",
      pcb_component_id: "pcb_component_0",
      layer: "top",
      route: [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        { x: 1, y: 2 },
        { x: 0, y: 0 },
      ],
      stroke_width: 0,
      is_filled: true,
      has_stroke: false,
    },
  ]

  const files = convertCircuitJsonToGerberFiles(circuitJson)
  const fab = files["F_Fab.gbr"]!

  expect(fab).toBeDefined()
  expect(getApertureDefs(fab)).toEqual(["%ADD10C,0.001000*%"])
  expect(fab).not.toContain("C,0.000000*")

  const regions = getRegionBlocks(fab)
  expect(regions).toHaveLength(1)
  expect(regions[0]).toBe(
    [
      "G36*",
      "X000000000Y000000000D02*",
      "X002000000Y000000000D01*",
      "X001000000Y002000000D01*",
      "X000000000Y000000000D01*",
      "G37*",
    ].join("\n"),
  )
  expect(getOutsideRegionDrawOps(fab)).toEqual([])
})

test("filled open pcb_fabrication_note_path closes contour and collapses consecutive duplicate points", () => {
  const circuitJson: AnyCircuitElement[] = [
    board,
    {
      type: "pcb_fabrication_note_path",
      pcb_fabrication_note_path_id: "fab_open_poly",
      pcb_component_id: "pcb_component_0",
      layer: "top",
      route: [
        { x: -1, y: -1 },
        { x: -1, y: -1 },
        { x: 1, y: -1 },
        { x: 0, y: 1 },
      ],
      stroke_width: 0.1,
      is_filled: true,
      has_stroke: false,
    },
  ]

  const files = convertCircuitJsonToGerberFiles(circuitJson)
  const fab = files["F_Fab.gbr"]!

  expect(getApertureDefs(fab)).toEqual(["%ADD10C,0.001000*%"])
  const regions = getRegionBlocks(fab)
  expect(regions).toHaveLength(1)
  expect(regions[0]).toBe(
    [
      "G36*",
      "X-01000000Y-01000000D02*",
      "X001000000Y-01000000D01*",
      "X000000000Y001000000D01*",
      "X-01000000Y-01000000D01*",
      "G37*",
    ].join("\n"),
  )
  expect(getOutsideRegionDrawOps(fab)).toEqual([])
})

test("filled and stroked pcb_fabrication_note_path emits both a Gerber region and stroked outline", () => {
  const circuitJson: AnyCircuitElement[] = [
    board,
    {
      type: "pcb_fabrication_note_path",
      pcb_fabrication_note_path_id: "fab_fill_and_stroke",
      pcb_component_id: "pcb_component_0",
      layer: "top",
      route: [
        { x: 0, y: 0 },
        { x: 3, y: 0 },
        { x: 3, y: 1 },
        { x: 0, y: 0 },
      ],
      stroke_width: 0.15,
      is_filled: true,
      has_stroke: true,
    },
  ]

  const files = convertCircuitJsonToGerberFiles(circuitJson)
  const fab = files["F_Fab.gbr"]!

  expect(getApertureDefs(fab)).toEqual([
    "%ADD10C,0.150000*%",
    "%ADD11C,0.001000*%",
  ])
  expect(getRegionBlocks(fab)).toHaveLength(1)
  expect(getOutsideRegionDrawOps(fab)).toEqual([
    "X000000000Y000000000D02*",
    "X003000000Y000000000D01*",
    "X003000000Y001000000D01*",
    "X000000000Y000000000D01*",
  ])
})

test("pcb_fabrication_note_path with has_stroke:false and is_filled:false emits no apertures or draws", () => {
  const circuitJson: AnyCircuitElement[] = [
    board,
    {
      type: "pcb_fabrication_note_path",
      pcb_fabrication_note_path_id: "fab_disabled",
      pcb_component_id: "pcb_component_0",
      layer: "top",
      route: [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        { x: 1, y: 2 },
      ],
      stroke_width: 0.1,
      is_filled: false,
      has_stroke: false,
    },
  ]

  const files = convertCircuitJsonToGerberFiles(circuitJson)
  const fab = files["F_Fab.gbr"]!

  expect(getApertureDefs(fab)).toEqual([])
  expect(getRegionBlocks(fab)).toEqual([])
  expect(getOutsideRegionDrawOps(fab)).toEqual([])
})

test("zero stroke_width omits illegal zero-diameter stroke apertures on filled fabrication paths and rects", () => {
  const circuitJson: AnyCircuitElement[] = [
    board,
    {
      type: "pcb_fabrication_note_path",
      pcb_fabrication_note_path_id: "fab_path_zero_stroke",
      pcb_component_id: "pcb_component_0",
      layer: "top",
      route: [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        { x: 1, y: 2 },
      ],
      stroke_width: 0,
      is_filled: true,
    },
    {
      type: "pcb_fabrication_note_rect",
      pcb_fabrication_note_rect_id: "fab_rect_zero_stroke",
      pcb_component_id: "pcb_component_0",
      layer: "top",
      center: { x: 5, y: 0 },
      width: 2,
      height: 1,
      stroke_width: 0,
      is_filled: true,
    },
  ]

  const files = convertCircuitJsonToGerberFiles(circuitJson)
  const fab = files["F_Fab.gbr"]!

  expect(getApertureDefs(fab)).toEqual(["%ADD10C,0.001000*%"])
  expect(fab).not.toContain("C,0.000000*")
  expect(getRegionBlocks(fab)).toHaveLength(2)
  expect(getOutsideRegionDrawOps(fab)).toEqual([])
})

test("filled pcb_fabrication_note_path exports on B_Fab and mirrors Y with flip_y_axis", () => {
  const circuitJson: AnyCircuitElement[] = [
    board,
    {
      type: "pcb_fabrication_note_path",
      pcb_fabrication_note_path_id: "fab_bottom_polarity",
      pcb_component_id: "pcb_component_0",
      layer: "bottom",
      route: [
        { x: 0, y: 1 },
        { x: 2, y: 1 },
        { x: 1, y: 3 },
        { x: 0, y: 1 },
      ],
      stroke_width: 0,
      is_filled: true,
      has_stroke: false,
    },
  ]

  const files = convertCircuitJsonToGerberFiles(circuitJson, {
    flip_y_axis: true,
  })

  expect(files["F_Fab.gbr"]).toBeUndefined()
  const bFab = files["B_Fab.gbr"]!
  expect(bFab).toContain("%TF.FileFunction,Other,Fab,Bot*%")
  expect(getApertureDefs(bFab)).toEqual(["%ADD10C,0.001000*%"])
  expect(getRegionBlocks(bFab)).toEqual([
    [
      "G36*",
      "X000000000Y-01000000D02*",
      "X002000000Y-01000000D01*",
      "X001000000Y-03000000D01*",
      "X000000000Y-01000000D01*",
      "G37*",
    ].join("\n"),
  ])
  expect(getOutsideRegionDrawOps(bFab)).toEqual([])
})

test("degenerate filled pcb_fabrication_note_path with fewer than 3 distinct vertices emits no region", () => {
  const circuitJson: AnyCircuitElement[] = [
    board,
    {
      type: "pcb_fabrication_note_path",
      pcb_fabrication_note_path_id: "fab_degenerate",
      pcb_component_id: "pcb_component_0",
      layer: "top",
      route: [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        { x: 0, y: 0 },
      ],
      stroke_width: 0,
      is_filled: true,
      has_stroke: false,
    },
  ]

  const files = convertCircuitJsonToGerberFiles(circuitJson)
  const fab = files["F_Fab.gbr"]!

  expect(getApertureDefs(fab)).toEqual([])
  expect(getRegionBlocks(fab)).toEqual([])
  expect(getOutsideRegionDrawOps(fab)).toEqual([])
})

test("default pcb_fabrication_note_path remains stroked without a filled region", () => {
  const circuitJson: AnyCircuitElement[] = [
    board,
    {
      type: "pcb_fabrication_note_path",
      pcb_fabrication_note_path_id: "fab_default_open",
      pcb_component_id: "pcb_component_0",
      layer: "top",
      route: [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        { x: 2, y: 1 },
      ],
      stroke_width: 0.1,
    },
  ]

  const files = convertCircuitJsonToGerberFiles(circuitJson)
  const fab = files["F_Fab.gbr"]!

  expect(getApertureDefs(fab)).toEqual(["%ADD10C,0.100000*%"])
  expect(getRegionBlocks(fab)).toEqual([])
  expect(getOutsideRegionDrawOps(fab)).toEqual([
    "X000000000Y000000000D02*",
    "X002000000Y000000000D01*",
    "X002000000Y001000000D01*",
  ])
})
