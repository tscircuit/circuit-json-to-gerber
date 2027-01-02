import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToGerberFiles } from "../src"
import { panelBoardOutlines } from "./fixtures/panel-board-outlines"

const exportSpecs = (elements: AnyCircuitElement[], flip_y_axis = false) => {
  const files = convertCircuitJsonToGerberFiles(elements, { flip_y_axis })
  return JSON.parse(files["Gerber_job.gbrjob"]).GeneralSpecs
}

test("job size follows the finished outline, including edge cuts", () => {
  const board: AnyCircuitElement = {
    type: "pcb_board",
    pcb_board_id: "board",
    center: { x: 21, y: -7 },
    width: 40,
    height: 30,
    num_layers: 6,
    thickness: 1.2,
    material: "fr4",
    outline: [
      { x: 11, y: -11 },
      { x: 31, y: -11 },
      { x: 31, y: -3 },
      { x: 15, y: -3 },
      { x: 11, y: -7 },
    ],
  }
  const elements: AnyCircuitElement[] = [board]
  expect(exportSpecs(elements).Size).toEqual({ X: 20, Y: 8 })

  // Mill the last 2 mm off the right edge.
  elements.push({
    type: "pcb_cutout",
    pcb_cutout_id: "trim",
    shape: "rect",
    center: { x: 31, y: -7 },
    width: 4,
    height: 12,
  })
  for (const flip of [false, true]) {
    const specs = exportSpecs(elements, flip)
    expect(specs.Size).toEqual({ X: 18, Y: 8 })
    expect(specs.LayerNumber).toBe(6)
    expect(specs.BoardThickness).toBe(1.2)
  }
})

test("a panel job describes the panel rather than its first board", () => {
  expect(exportSpecs(panelBoardOutlines)).toMatchObject({
    Size: { X: 60, Y: 30 },
    LayerNumber: 2,
    BoardThickness: 1.6,
  })

  const mixed = panelBoardOutlines.map((element) =>
    element.type === "pcb_board" && element.pcb_board_id === "right"
      ? { ...element, num_layers: 4 }
      : element,
  )
  const specs = exportSpecs(mixed)
  expect(specs.LayerNumber).toBeUndefined()
  expect(specs.Size).toEqual({ X: 60, Y: 30 })
  expect(specs.BoardThickness).toBe(1.6)
})

test("job size uses the written coordinates and ignores standalone slots", () => {
  const specs = exportSpecs([
    {
      type: "pcb_board",
      pcb_board_id: "board",
      center: { x: 10.0000004, y: -8 },
      width: 3.0000004,
      height: 4,
      thickness: 0.8,
      material: "fr4",
      num_layers: 2,
    },
    {
      type: "pcb_cutout",
      pcb_cutout_id: "outside",
      shape: "rect",
      center: { x: 20, y: 0 },
      width: 1,
      height: 1,
    },
  ])
  // X endpoints are written as 8.500000 and 11.500001 mm.
  expect(specs.Size).toEqual({ X: 3.000001, Y: 4 })
})
