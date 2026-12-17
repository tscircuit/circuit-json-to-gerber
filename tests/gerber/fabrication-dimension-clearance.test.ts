import { expect, test } from "bun:test"
import type { PcbFabricationNoteDimension } from "circuit-json"
import { convertCircuitJsonToGerberFiles } from "src/convert-circuit-json-to-gerber-files"
import { convertCircuitJsonToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import { regionPoints } from "tests/fixtures/soldermask-opening"

const dimension: PcbFabricationNoteDimension = {
  type: "pcb_fabrication_note_dimension",
  pcb_fabrication_note_dimension_id: "dim1",
  pcb_component_id: "component1",
  layer: "top",
  from: { x: -5, y: 0 },
  to: { x: 5, y: 0 },
  offset: 1,
  text: "10.0",
  font: "tscircuit2024",
  font_size: 1,
  arrow_size: 0.6,
}

const labelPoints = (
  note: PcbFabricationNoteDimension,
  flip_y_axis = false,
) => {
  const layer = note.layer === "top" ? "F_Fab" : "B_Fab"
  const points = (element: PcbFabricationNoteDimension) =>
    regionPoints(
      convertCircuitJsonToGerberCommands([element], { flip_y_axis })[layer],
    )
  const lines = points({ ...note, text: undefined })
  const labeled = points(note)
  expect(labeled.slice(0, lines.length)).toEqual(lines)
  expect(labeled.length).toBeGreaterThan(lines.length)
  return labeled.slice(lines.length)
}

test("dimension labels sit beyond the measurement line on either side", async () => {
  const below = {
    ...dimension,
    pcb_fabrication_note_dimension_id: "dim2",
    offset: -1,
  }
  const files = convertCircuitJsonToGerberFiles([dimension, below])
  await expect({ F_Fab: files["F_Fab.gbr"] }).toMatchGerberLayerOverlaySnapshot(
    import.meta.path,
    "fabrication-dimension-clearance",
    ["F_Fab"],
    { colors: { F_Fab: "#ffd45b" }, backgroundColor: "#1e2630" },
  )

  // The line is 0.1 mm wide and the text strokes are 0.09 mm wide.
  for (const note of [dimension, below]) {
    for (const flip of [false, true]) {
      const side = Math.sign(note.offset!) * (flip ? -1 : 1)
      for (const point of labelPoints(note, flip)) {
        expect(side * point.y).toBeGreaterThan(1 + 0.095)
      }
    }
  }
})

test("a horizontal label clears a vertical back fabrication dimension", () => {
  const points = labelPoints({
    ...dimension,
    layer: "bottom",
    from: { x: 0, y: -5 },
    to: { x: 0, y: 5 },
    offset_direction: { x: 1, y: 0 },
    offset_distance: 2,
    text_ccw_rotation: 0,
  })
  for (const point of points) expect(point.x).toBeGreaterThan(2 + 0.095)
})
