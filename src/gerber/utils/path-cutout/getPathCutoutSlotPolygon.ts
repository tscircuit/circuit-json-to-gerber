import type { Polygon } from "polygon-clipping"
import { getSolidCutoutOutlinePolygon } from "../boardCutoutGeometry"
import type { PathCutoutSlot } from "./types"

export const getPathCutoutSlotPolygon = (
  slot: PathCutoutSlot,
): Polygon | null => {
  if (slot.kind === "rect") {
    return getSolidCutoutOutlinePolygon(slot.cutout)
  }
  if (slot.rings.length === 0) return null
  return slot.rings.map((ring) => ring.map((point) => [point.x, point.y]))
}
