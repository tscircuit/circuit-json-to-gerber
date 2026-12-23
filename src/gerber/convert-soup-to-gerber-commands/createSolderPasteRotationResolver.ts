import type { AnyCircuitElement, PcbSolderPaste } from "circuit-json"

export const createSolderPasteRotationResolver = (
  circuitJson: AnyCircuitElement[],
) => {
  let rotations: Map<string, number> | undefined

  return (paste: PcbSolderPaste): number => {
    if ("ccw_rotation" in paste && typeof paste.ccw_rotation === "number") {
      return paste.ccw_rotation
    }
    if (!("x" in paste)) return 0

    // Only older paste records need a lookup. Keep the first rotated hole at each point.
    if (!rotations) {
      rotations = new Map()
      for (const hole of circuitJson) {
        if (
          hole.type !== "pcb_plated_hole" ||
          !("ccw_rotation" in hole) ||
          typeof hole.ccw_rotation !== "number"
        )
          continue
        const key = `${hole.x}:${hole.y}`
        if (!rotations.has(key)) rotations.set(key, hole.ccw_rotation)
      }
    }
    return rotations.get(`${paste.x}:${paste.y}`) ?? 0
  }
}
