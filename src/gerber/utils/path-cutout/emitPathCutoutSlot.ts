import type { gerberBuilder } from "../../gerber-builder"
import { emitCutoutEdgeCuts } from "../emitCutoutEdgeCuts"
import type { PathCutoutSlot } from "./types"

type GerberBuilder = ReturnType<typeof gerberBuilder>

export const emitPathCutoutSlot = ({
  slot,
  builder,
  mfy,
  drawCw,
}: {
  slot: PathCutoutSlot
  builder: GerberBuilder
  mfy: (y: number) => number
  drawCw: boolean
}) => {
  if (slot.kind === "rect") {
    emitCutoutEdgeCuts({
      cutout: slot.cutout,
      builder,
      mfy,
      drawCw,
    })
    return
  }

  for (const [ringIndex, ring] of slot.rings.entries()) {
    if (ring.length < 3) continue
    let area2 = 0
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i]!
      const b = ring[(i + 1) % ring.length]!
      area2 += a.x * mfy(b.y) - b.x * mfy(a.y)
    }
    const wantCw = ringIndex === 0 ? drawCw : !drawCw
    const isCurrentlyCw = area2 < 0
    const ordered = isCurrentlyCw === wantCw ? ring : [...ring].reverse()

    builder.add("move_operation", { x: ordered[0]!.x, y: mfy(ordered[0]!.y) })
    for (let i = 1; i < ordered.length; i++) {
      builder.add("plot_operation", { x: ordered[i]!.x, y: mfy(ordered[i]!.y) })
    }
    builder.add("plot_operation", { x: ordered[0]!.x, y: mfy(ordered[0]!.y) })
  }
}
