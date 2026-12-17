import { expect, test } from "bun:test"
import { pcb_plated_hole, pcb_trace } from "circuit-json"
import { convertCircuitJsonToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import { stringifyGerberCommandLayers } from "src/gerber/stringify-gerber"
import { regionPoints } from "tests/fixtures/soldermask-opening"

const pad = {
  type: "pcb_plated_hole",
  pcb_plated_hole_id: "slotted_pad",
  shape: "rotated_pill_hole_with_rect_pad",
  pad_shape: "rect",
  rect_pad_width: 1.2,
  rect_pad_height: 3,
  rect_ccw_rotation: 90,
  hole_shape: "rotated_pill",
  hole_width: 2.4,
  hole_height: 0.6,
  hole_ccw_rotation: 0,
  soldermask_margin: 0.05,
  layers: ["top", "bottom"],
  x: 0,
  y: 0,
}

test("the horizontal slot stays inside the pad without bridging a nearby trace", async () => {
  const trace = pcb_trace.parse({
    type: "pcb_trace",
    pcb_trace_id: "adjacent",
    route: [-2, 2].map((x) => ({
      route_type: "wire",
      layer: "top",
      width: 0.2,
      x,
      y: 1,
    })),
  })
  const { F_Cu } = convertCircuitJsonToGerberCommands([
    pcb_plated_hole.parse(pad),
    trace,
  ])
  await expect(
    stringifyGerberCommandLayers({ F_Cu }),
  ).toMatchGerberLayerOverlaySnapshot(
    import.meta.path,
    "rotated-slot-rect-pad",
    ["F_Cu"],
    { colors: { F_Cu: "#edaa52" }, backgroundColor: "#1e2630" },
  )

  // The pad ends at y = 0.6 and the nearest trace edge is at y = 0.9.
  const end = F_Cu.findIndex((command) => command.command_code === "G37")
  const padTop = Math.max(...regionPoints(F_Cu.slice(0, end)).map((p) => p.y))
  expect(0.9 - padTop).toBeCloseTo(0.3)
})

test("equivalent slot orientations give the same copper and mask regions", () => {
  const wideSlot = pcb_plated_hole.parse({
    ...pad,
    rect_ccw_rotation: 127,
    hole_ccw_rotation: 37,
  })
  const tallSlot = pcb_plated_hole.parse({
    ...pad,
    rect_ccw_rotation: 127,
    hole_width: pad.hole_height,
    hole_height: pad.hole_width,
    hole_ccw_rotation: 127,
  })
  for (const flip_y_axis of [false, true]) {
    const a = convertCircuitJsonToGerberCommands([wideSlot], { flip_y_axis })
    const b = convertCircuitJsonToGerberCommands([tallSlot], { flip_y_axis })
    for (const key of ["F_Cu", "B_Cu", "F_Mask", "B_Mask"] as const) {
      const points = regionPoints(a[key])
      expect(points).toHaveLength(5)
      expect(points).toEqual(regionPoints(b[key]))
      const [p, q] = points
      expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeCloseTo(
        key.endsWith("Mask") ? 1.3 : 1.2,
      )
    }
  }
})
