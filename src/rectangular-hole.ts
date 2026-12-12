import type { AnyCircuitElement, PcbHole } from "circuit-json"

export const isRectangularHole = (
  element: AnyCircuitElement,
): element is PcbHole & { hole_shape: "rect" | "square" } =>
  element.type === "pcb_hole" &&
  (element.hole_shape === "rect" || element.hole_shape === "square")

// A drill or G85 slot would round the corners. Use the existing cutout path.
export const getEdgeCutElement = (
  element: AnyCircuitElement,
): AnyCircuitElement => {
  if (!isRectangularHole(element)) return element

  return {
    type: "pcb_cutout",
    pcb_cutout_id: element.pcb_hole_id,
    shape: "rect",
    center: { x: element.x, y: element.y },
    width: "hole_width" in element ? element.hole_width : element.hole_diameter,
    height:
      "hole_height" in element ? element.hole_height : element.hole_diameter,
  }
}
