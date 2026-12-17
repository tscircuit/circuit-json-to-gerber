import type { AnyCircuitElement, Point } from "circuit-json"
import polygonClipping, { type Polygon } from "polygon-clipping"
import type { OuterLayerRef } from "./fabricationLayerRefs"
import { getSignedPolygonArea } from "./offsetPolygonOutline"

export const getPasteRegionsWithHoles = (
  circuitJson: AnyCircuitElement[],
  layer: OuterLayerRef,
) => {
  const regions: Point[][][] = []
  for (const element of circuitJson) {
    if (
      element.type === "pcb_solder_paste" &&
      element.layer === layer &&
      element.shape === "polygon" &&
      element.holes?.length
    ) {
      regions.push([element.points, ...element.holes])
    }
  }
  if (regions.length < 2) return regions

  // Resolve overlapping frames before clearing any holes. A hole in one
  // aperture may contain material from another aperture on the same stencil.
  const polygons = regions.map<Polygon>((region) =>
    region.map((ring) => ring.map(({ x, y }) => [x, y])),
  )
  return polygonClipping
    .union(polygons[0], ...polygons.slice(1))
    .map((polygon) =>
      // Clipping closes rings. The Gerber region writer adds its own closure.
      polygon.map((ring) => ring.slice(0, -1).map(([x, y]) => ({ x, y }))),
    )
    .sort(
      // Draw enclosing regions first so that islands survive their clear passes.
      (a, b) =>
        Math.abs(getSignedPolygonArea(b[0])) -
        Math.abs(getSignedPolygonArea(a[0])),
    )
}
