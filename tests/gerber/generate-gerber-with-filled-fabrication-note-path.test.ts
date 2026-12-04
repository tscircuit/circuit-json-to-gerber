import { expect, test } from "bun:test"
import type {
  AnyCircuitElement,
  PcbBoard,
  PcbFabricationNotePath,
} from "circuit-json"
import { convertCircuitJsonToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import { stringifyGerberCommandLayers } from "src/gerber/stringify-gerber"

const board: PcbBoard = {
  type: "pcb_board",
  pcb_board_id: "pcb_board_0",
  center: { x: 0, y: 0 },
  width: 20,
  height: 20,
  thickness: 1.6,
  num_layers: 2,
  material: "fr4",
}

const makeFabPath = (
  overrides: Partial<PcbFabricationNotePath>,
): PcbFabricationNotePath => ({
  type: "pcb_fabrication_note_path",
  pcb_fabrication_note_path_id: "fab_path_0",
  pcb_component_id: "pcb_component_0",
  layer: "top",
  route: [
    { x: 0, y: 0 },
    { x: 2, y: 0 },
    { x: 1, y: 1.5 },
  ],
  stroke_width: 0.1,
  ...overrides,
})

const getRegions = (gerber: string): string[] =>
  gerber.match(/G36\*[\s\S]*?G37\*/g) ?? []

const stripRegions = (gerber: string): string =>
  gerber.replace(/G36\*[\s\S]*?G37\*/g, "")

test("fill-only pcb_fabrication_note_path emits a closed region without stroke or zero-diameter aperture", () => {
  const circuitJson: AnyCircuitElement[] = [
    board,
    makeFabPath({
      is_filled: true,
      has_stroke: false,
      stroke_width: 0,
    }),
  ]

  const gerber = stringifyGerberCommandLayers(
    convertCircuitJsonToGerberCommands(circuitJson),
  ).F_Fab

  expect(gerber).toBeDefined()
  expect(getRegions(gerber!)).toHaveLength(1)
  expect(gerber).not.toContain("C,0.000000*%")
  expect(stripRegions(gerber!).match(/D0[123]\*/g) ?? []).toHaveLength(0)
})

test("pcb_fabrication_note_path with is_filled:true and stroke_width:0 emits only a region and no zero-diameter aperture", () => {
  const circuitJson: AnyCircuitElement[] = [
    board,
    makeFabPath({
      is_filled: true,
      stroke_width: 0,
    }),
  ]

  const gerber = stringifyGerberCommandLayers(
    convertCircuitJsonToGerberCommands(circuitJson),
  ).F_Fab

  expect(gerber).toBeDefined()
  expect(getRegions(gerber!)).toHaveLength(1)
  expect(gerber).not.toContain("C,0.000000*%")
  expect(stripRegions(gerber!).match(/D0[123]\*/g) ?? []).toHaveLength(0)
})

test("pcb_fabrication_note_path with is_filled:true and default has_stroke emits both region and stroke", () => {
  const circuitJson: AnyCircuitElement[] = [
    board,
    makeFabPath({
      is_filled: true,
      stroke_width: 0.15,
    }),
  ]

  const gerber = stringifyGerberCommandLayers(
    convertCircuitJsonToGerberCommands(circuitJson),
  ).F_Fab

  expect(gerber).toBeDefined()
  expect(getRegions(gerber!)).toHaveLength(1)
  expect(gerber).toContain("C,0.150000*%")
  expect(stripRegions(gerber!).match(/D01\*/g) ?? []).toHaveLength(2)
})

test("pcb_fabrication_note_path with has_stroke:false and is_filled:false emits no draw ops or apertures", () => {
  const circuitJson: AnyCircuitElement[] = [
    board,
    makeFabPath({
      is_filled: false,
      has_stroke: false,
      stroke_width: 0.12,
    }),
  ]

  const gerber = stringifyGerberCommandLayers(
    convertCircuitJsonToGerberCommands(circuitJson),
  ).F_Fab

  expect(gerber).toBeDefined()
  expect(getRegions(gerber!)).toHaveLength(0)
  expect(gerber).not.toContain("C,0.120000*%")
  expect(gerber!.match(/D0[123]\*/g) ?? []).toHaveLength(0)
})

test("already-closed filled pcb_fabrication_note_path does not duplicate the closing segment", () => {
  const circuitJson: AnyCircuitElement[] = [
    board,
    makeFabPath({
      is_filled: true,
      has_stroke: false,
      route: [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
        { x: 1, y: 1.5 },
        { x: 0, y: 0 },
      ],
    }),
  ]

  const gerber = stringifyGerberCommandLayers(
    convertCircuitJsonToGerberCommands(circuitJson),
  ).F_Fab

  const regions = getRegions(gerber!)
  expect(regions).toHaveLength(1)
  expect(regions[0]!.match(/D01\*/g) ?? []).toHaveLength(3)
})

test("filled pcb_fabrication_note_path on bottom layer respects flip_y_axis", () => {
  const circuitJson: AnyCircuitElement[] = [
    board,
    makeFabPath({
      layer: "bottom",
      is_filled: true,
      has_stroke: false,
      route: [
        { x: 1, y: 2 },
        { x: 3, y: 2 },
        { x: 2, y: 4 },
      ],
    }),
  ]

  const layers = stringifyGerberCommandLayers(
    convertCircuitJsonToGerberCommands(circuitJson, { flip_y_axis: true }),
  )

  expect(layers.F_Fab).toBeUndefined()
  expect(layers.B_Fab).toBeDefined()
  const regions = getRegions(layers.B_Fab!)
  expect(regions).toHaveLength(1)
  expect(regions[0]).toContain("X001000000Y-02000000D02*")
  expect(regions[0]).toContain("X002000000Y-04000000D01*")
})

test("degenerate filled pcb_fabrication_note_path with fewer than 3 vertices does not emit a region", () => {
  const circuitJson: AnyCircuitElement[] = [
    board,
    makeFabPath({
      pcb_fabrication_note_path_id: "fab_line",
      is_filled: true,
      has_stroke: false,
      route: [
        { x: 0, y: 0 },
        { x: 2, y: 0 },
      ],
    }),
    makeFabPath({
      pcb_fabrication_note_path_id: "fab_closed_line",
      is_filled: true,
      has_stroke: false,
      route: [
        { x: 0, y: 1 },
        { x: 2, y: 1 },
        { x: 0, y: 1 },
      ],
    }),
  ]

  const gerber = stringifyGerberCommandLayers(
    convertCircuitJsonToGerberCommands(circuitJson),
  ).F_Fab

  expect(gerber).toBeDefined()
  expect(getRegions(gerber!)).toHaveLength(0)
  expect(gerber!.match(/D0[123]\*/g) ?? []).toHaveLength(0)
})

test("pcb_fabrication_note_rect with is_filled:true and stroke_width:0 emits only a region and no zero-diameter aperture", () => {
  const circuitJson: AnyCircuitElement[] = [
    board,
    {
      type: "pcb_fabrication_note_rect",
      pcb_fabrication_note_rect_id: "fab_rect_0",
      pcb_component_id: "pcb_component_0",
      layer: "top",
      center: { x: 0, y: 0 },
      width: 4,
      height: 2,
      stroke_width: 0,
      is_filled: true,
    },
  ]

  const gerber = stringifyGerberCommandLayers(
    convertCircuitJsonToGerberCommands(circuitJson),
  ).F_Fab

  expect(gerber).toBeDefined()
  expect(getRegions(gerber!)).toHaveLength(1)
  expect(gerber).not.toContain("C,0.000000*%")
  expect(stripRegions(gerber!).match(/D0[123]\*/g) ?? []).toHaveLength(0)
})
