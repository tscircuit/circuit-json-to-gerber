import type { AnyCircuitElement, PcbHole } from "circuit-json"

export type RotatedRectangularHole = {
  type: "pcb_hole"
  pcb_hole_id: string
  hole_shape: "rotated_rect"
  hole_width: number
  hole_height: number
  ccw_rotation?: number
  x: number
  y: number
  is_covered_with_solder_mask?: boolean
  soldermask_margin?: number
}

export type RectangularPcbHole =
  | (PcbHole & { hole_shape: "rect" | "square" })
  | RotatedRectangularHole

export const isRectangularHole = (
  element: AnyCircuitElement | RotatedRectangularHole,
): element is RectangularPcbHole => {
  if (element.type !== "pcb_hole") return false
  const holeShape = (element as { hole_shape?: string }).hole_shape
  return (
    holeShape === "rect" ||
    holeShape === "square" ||
    holeShape === "rotated_rect"
  )
}

export const getRectangularHoleDimensions = (element: RectangularPcbHole) => ({
  width: "hole_width" in element ? element.hole_width : element.hole_diameter,
  height:
    "hole_height" in element ? element.hole_height : element.hole_diameter,
  ccwRotation:
    "ccw_rotation" in element && typeof element.ccw_rotation === "number"
      ? element.ccw_rotation
      : 0,
})

// A drill or G85 slot would round the corners. Use the existing cutout path.
export const getEdgeCutElement = (
  element: AnyCircuitElement,
): AnyCircuitElement => {
  if (!isRectangularHole(element)) return element
  const { width, height, ccwRotation } = getRectangularHoleDimensions(element)

  return {
    type: "pcb_cutout",
    pcb_cutout_id: element.pcb_hole_id,
    shape: "rect",
    center: { x: element.x, y: element.y },
    width,
    height,
    ...(ccwRotation ? { rotation: ccwRotation } : {}),
  }
}
