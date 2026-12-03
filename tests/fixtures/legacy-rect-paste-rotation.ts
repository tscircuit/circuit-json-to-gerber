import {
  pcb_plated_hole,
  pcb_solder_paste,
  type AnyCircuitElement,
} from "circuit-json"

export const board: AnyCircuitElement = {
  type: "pcb_board",
  pcb_board_id: "board",
  center: { x: 0, y: 0 },
  width: 16,
  height: 10,
  num_layers: 2,
  thickness: 1.6,
  material: "fr4",
}

export const createLegacyRectPasteFixture = ({
  layer = "top",
  rotation = 30,
  width = 2.4,
  height = 1.1,
  x = 1.25,
  y = -0.75,
}: {
  layer?: "top" | "bottom"
  rotation?: number
  width?: number
  height?: number
  x?: number
  y?: number
} = {}) => {
  const hole = pcb_plated_hole.parse({
    type: "pcb_plated_hole",
    shape: "pill",
    x,
    y,
    outer_width: width / 0.7,
    outer_height: height / 0.7,
    hole_width: width / 2,
    hole_height: height / 2,
    ccw_rotation: rotation,
    layers: ["top", "bottom"],
  })
  const paste = pcb_solder_paste.parse({
    type: "pcb_solder_paste",
    shape: "rect",
    layer,
    x,
    y,
    width,
    height,
  })
  if (paste.shape !== "rect")
    throw new Error("Expected rectangular paste fixture")
  return { hole, paste }
}
