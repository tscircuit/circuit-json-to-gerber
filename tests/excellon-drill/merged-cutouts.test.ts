import { expect, test } from "bun:test"
import { pcb_board, pcb_cutout, pcb_hole } from "circuit-json"
import { convertCircuitJsonToGerberFiles } from "src/convert-circuit-json-to-gerber-files"

const board = pcb_board.parse({
  type: "pcb_board",
  pcb_board_id: "board",
  center: { x: 0, y: 0 },
  width: 20,
  height: 15,
  num_layers: 2,
  thickness: 1.6,
  material: "fr4",
})

const circle = (x: number) =>
  pcb_cutout.parse({
    type: "pcb_cutout",
    pcb_cutout_id: `circle-${x}`,
    shape: "circle",
    center: { x, y: 2 },
    radius: 1.5,
  })

test("overlapping circles produce one routed opening and no separate drill hits", () => {
  const files = convertCircuitJsonToGerberFiles([board, circle(-1), circle(1)])

  // One move for the board perimeter and one for the merged opening.
  expect(files["Edge_Cuts.gbr"].match(/D02\*/g)).toHaveLength(2)
  expect(files["drill_npth.drl"]).toBeUndefined()
})

test("an isolated circle using the same diameter still gets drilled", () => {
  for (const flip_y_axis of [false, true]) {
    const files = convertCircuitJsonToGerberFiles(
      [board, circle(-1), circle(6), circle(1)],
      { flip_y_axis },
    )
    const drills = files["drill_npth.drl"]
    expect(drills).toContain("T10C3.000000")
    expect(drills.match(/^X.*$/gm)).toEqual([
      flip_y_axis ? "X6.0000Y-2.0000" : "X6.0000Y2.0000",
    ])
  }
})

test("a circle merged into a rectangular hole leaves only the separate mounting drill", () => {
  const slot = pcb_hole.parse({
    type: "pcb_hole",
    pcb_hole_id: "slot",
    hole_shape: "rect",
    hole_width: 5,
    hole_height: 1,
    x: 0,
    y: 2,
  })
  const mountingHole = pcb_hole.parse({
    type: "pcb_hole",
    pcb_hole_id: "mount",
    hole_shape: "circle",
    hole_diameter: 0.9,
    x: 6,
    y: 3,
  })
  const files = convertCircuitJsonToGerberFiles([
    board,
    slot,
    circle(0),
    mountingHole,
  ])
  expect(files["Edge_Cuts.gbr"].match(/D02\*/g)).toHaveLength(2)
  const drills = files["drill_npth.drl"]
  expect(drills.match(/^T\d+C.*$/gm)).toEqual(["T10C0.900000"])
  expect(drills.match(/^X.*$/gm)).toEqual(["X6.0000Y3.0000"])
})
