import polygonClipping, { type Polygon } from "polygon-clipping"

export const doesPolygonOverlapBoardEdge = ({
  cutoutOutlinePolygon,
  boardOutlinePolygons,
}: {
  cutoutOutlinePolygon: Polygon
  boardOutlinePolygons: Polygon[]
}): boolean =>
  boardOutlinePolygons.some((boardOutlinePolygon) => {
    const overlapsBoard =
      polygonClipping.intersection(boardOutlinePolygon, cutoutOutlinePolygon)
        .length > 0
    if (!overlapsBoard) return false

    const extendsOutsideBoard =
      polygonClipping.difference(cutoutOutlinePolygon, boardOutlinePolygon)
        .length > 0
    if (extendsOutsideBoard) return true

    const diff = polygonClipping.difference(
      boardOutlinePolygon,
      cutoutOutlinePolygon,
    )
    const beforeHoles = boardOutlinePolygon.length - 1
    const afterHoles = diff.reduce((sum, poly) => sum + poly.length - 1, 0)
    return afterHoles <= beforeHoles
  })
