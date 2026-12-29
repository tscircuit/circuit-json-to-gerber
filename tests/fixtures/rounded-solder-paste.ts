import type { AnyCircuitElement } from "circuit-json"

export const PAD_CORNER_RADIUS = 0.4
export const PASTE_CORNER_RADIUS = 0.28

/**
 * Two rounded pads, a rect and a 30 degree rotated rect, each with rounded
 * paste on the given outer layer and a silkscreen label stating its radii.
 */
export const getRoundedSolderPasteCircuitJson = ({
  layer,
}: {
  layer: "top" | "bottom"
}): AnyCircuitElement[] => [
  {
    type: "pcb_board",
    pcb_board_id: "pcb_board_0",
    center: { x: 0, y: 0 },
    width: 12,
    height: 6,
    num_layers: 2,
    thickness: 1.6,
    material: "fr4",
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "pad_rect",
    pcb_component_id: "pcb_component_1",
    layer,
    shape: "rect",
    x: -3,
    y: 0.4,
    width: 2,
    height: 1.5,
    corner_radius: PAD_CORNER_RADIUS,
  },
  {
    type: "pcb_solder_paste",
    pcb_solder_paste_id: "paste_rect",
    pcb_smtpad_id: "pad_rect",
    pcb_component_id: "pcb_component_1",
    layer,
    shape: "rect",
    x: -3,
    y: 0.4,
    width: 1.4,
    height: 1.05,
    corner_radius: PASTE_CORNER_RADIUS,
  },
  {
    type: "pcb_silkscreen_text",
    pcb_silkscreen_text_id: "label_rect",
    font: "tscircuit2024",
    font_size: 0.3,
    text: "RECT",
    layer,
    anchor_position: { x: -3, y: -1.3 },
    anchor_alignment: "center",
  },
  {
    type: "pcb_silkscreen_text",
    pcb_silkscreen_text_id: "label_rect_radii",
    font: "tscircuit2024",
    font_size: 0.25,
    text: "PAD R0.4 PASTE R0.28",
    layer,
    anchor_position: { x: -3, y: -1.9 },
    anchor_alignment: "center",
  },
  {
    type: "pcb_smtpad",
    pcb_smtpad_id: "pad_rotated_rect",
    pcb_component_id: "pcb_component_1",
    layer,
    shape: "rotated_rect",
    x: 3,
    y: 0.4,
    width: 2,
    height: 1.5,
    corner_radius: PAD_CORNER_RADIUS,
    ccw_rotation: 30,
  },
  {
    type: "pcb_solder_paste",
    pcb_solder_paste_id: "paste_rotated_rect",
    pcb_smtpad_id: "pad_rotated_rect",
    pcb_component_id: "pcb_component_1",
    layer,
    shape: "rotated_rect",
    x: 3,
    y: 0.4,
    width: 1.4,
    height: 1.05,
    corner_radius: PASTE_CORNER_RADIUS,
    ccw_rotation: 30,
  },
  {
    type: "pcb_silkscreen_text",
    pcb_silkscreen_text_id: "label_rotated_rect",
    font: "tscircuit2024",
    font_size: 0.3,
    text: "ROTATED 30",
    layer,
    anchor_position: { x: 3, y: -1.3 },
    anchor_alignment: "center",
  },
  {
    type: "pcb_silkscreen_text",
    pcb_silkscreen_text_id: "label_rotated_rect_radii",
    font: "tscircuit2024",
    font_size: 0.25,
    text: "PAD R0.4 PASTE R0.28",
    layer,
    anchor_position: { x: 3, y: -1.9 },
    anchor_alignment: "center",
  },
]
