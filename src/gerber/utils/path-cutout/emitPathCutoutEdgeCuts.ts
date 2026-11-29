import type { PcbCutoutPath } from "circuit-json"
import type { Polygon } from "polygon-clipping"
import type { AnyGerberCommand } from "../../any_gerber_command"
import { gerberBuilder } from "../../gerber-builder"
import { doesPolygonOverlapBoardEdge } from "./doesPolygonOverlapBoardEdge"
import { emitPathCutoutSlot } from "./emitPathCutoutSlot"
import { getPathCutoutSlotPolygon } from "./getPathCutoutSlotPolygon"
import { getPathCutoutSlots } from "./getPathCutoutSlots"
import { isPolygonFullyInternal } from "./isPolygonFullyInternal"

export const emitPathCutoutEdgeCuts = ({
  cutout,
  ecLayer,
  boardOutlinePolygons,
  hasBoard,
  hasPanel,
  mfy,
}: {
  cutout: PcbCutoutPath
  ecLayer: AnyGerberCommand[]
  boardOutlinePolygons: Polygon[]
  hasBoard: boolean
  hasPanel: boolean
  mfy: (y: number) => number
}) => {
  const slots = getPathCutoutSlots(cutout)
  const cutoutBuilder = gerberBuilder().add("select_aperture", {
    aperture_number: 10,
  })
  let emittedAnySlot = false

  for (const slot of slots) {
    const slotPolygon = getPathCutoutSlotPolygon(slot)
    if (
      hasBoard &&
      !hasPanel &&
      slotPolygon &&
      doesPolygonOverlapBoardEdge({
        cutoutOutlinePolygon: slotPolygon,
        boardOutlinePolygons,
      })
    ) {
      continue
    }

    const drawCw =
      hasBoard &&
      !hasPanel &&
      slotPolygon !== null &&
      isPolygonFullyInternal({
        cutoutOutlinePolygon: slotPolygon,
        boardOutlinePolygons,
      })
    emitPathCutoutSlot({
      slot,
      builder: cutoutBuilder,
      mfy,
      drawCw,
    })
    emittedAnySlot = true
  }

  if (emittedAnySlot) {
    ecLayer.push(...cutoutBuilder.build())
  }
}
