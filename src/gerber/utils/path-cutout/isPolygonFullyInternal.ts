import polygonClipping, { type Polygon } from "polygon-clipping"

export const isPolygonFullyInternal = ({
  cutoutOutlinePolygon,
  boardOutlinePolygons,
}: {
  cutoutOutlinePolygon: Polygon
  boardOutlinePolygons: Polygon[]
}): boolean =>
  boardOutlinePolygons.some(
    (boardOutlinePolygon) =>
      polygonClipping.intersection(boardOutlinePolygon, cutoutOutlinePolygon)
        .length > 0 &&
      polygonClipping.difference(cutoutOutlinePolygon, boardOutlinePolygon)
        .length === 0,
  )
