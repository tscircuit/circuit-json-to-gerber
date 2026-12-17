import type { AnyCircuitElement, PcbSolderPaste } from "circuit-json"

export const getSolderPasteRotation = (
  paste: PcbSolderPaste,
  circuitJson: AnyCircuitElement[],
): number => {
  if ("ccw_rotation" in paste && typeof paste.ccw_rotation === "number") {
    return paste.ccw_rotation
  }

  if (paste.pcb_smtpad_id) {
    const linkedPad = circuitJson.find(
      (candidate) =>
        candidate.type === "pcb_smtpad" &&
        candidate.pcb_smtpad_id === paste.pcb_smtpad_id,
    )
    if (
      linkedPad &&
      "ccw_rotation" in linkedPad &&
      typeof linkedPad.ccw_rotation === "number"
    ) {
      return linkedPad.ccw_rotation
    }
  }

  if (!("x" in paste)) return 0

  for (const candidate of circuitJson) {
    if (
      candidate.type === "pcb_smtpad" &&
      "x" in candidate &&
      candidate.layer === paste.layer &&
      candidate.x === paste.x &&
      candidate.y === paste.y &&
      "ccw_rotation" in candidate &&
      typeof candidate.ccw_rotation === "number"
    ) {
      return candidate.ccw_rotation
    }
    if (
      candidate.type === "pcb_plated_hole" &&
      candidate.x === paste.x &&
      candidate.y === paste.y &&
      (!candidate.layers || candidate.layers.includes(paste.layer))
    ) {
      if (
        "ccw_rotation" in candidate &&
        typeof candidate.ccw_rotation === "number"
      ) {
        return candidate.ccw_rotation
      }
      if (
        "rect_ccw_rotation" in candidate &&
        typeof candidate.rect_ccw_rotation === "number"
      ) {
        return candidate.rect_ccw_rotation
      }
    }
  }

  return 0
}
