import type { AnyCircuitElement, PcbCutoutPath } from "circuit-json"
import type { Polygon } from "polygon-clipping"
import { doesPolygonOverlapBoardEdge } from "./doesPolygonOverlapBoardEdge"
import { getPathCutoutSlotPolygon } from "./getPathCutoutSlotPolygon"
import { getPathCutoutSlots } from "./getPathCutoutSlots"

export const getMergedPathCutoutPolygons = ({
  circuitJson,
  boardOutlinePolygons,
}: {
  circuitJson: AnyCircuitElement[]
  boardOutlinePolygons: Polygon[]
}): Polygon[] =>
  circuitJson
    .filter(
      (element): element is PcbCutoutPath =>
        element.type === "pcb_cutout" && element.shape === "path",
    )
    .flatMap((cutout) => getPathCutoutSlots(cutout))
    .map(getPathCutoutSlotPolygon)
    .filter((polygon): polygon is Polygon => polygon !== null)
    .filter((cutoutOutlinePolygon) =>
      doesPolygonOverlapBoardEdge({
        cutoutOutlinePolygon,
        boardOutlinePolygons,
      }),
    )
