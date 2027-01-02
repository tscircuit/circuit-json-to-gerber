import type { AnyGerberCommand } from "../any_gerber_command"
import { getGerberCoordinateWithPadding } from "../stringify-gerber/get-gerber-coordinate-with-padding"

// Board and panel outlines are emitted as line segments. Measure just these
// paths, after edge clipping, not the independent cutouts on Edge_Cuts.
export const createBoardProfile = (edgeCuts: AnyGerberCommand[]) => {
  let minX = Number.POSITIVE_INFINITY
  let minY = Number.POSITIVE_INFINITY
  let maxX = Number.NEGATIVE_INFINITY
  let maxY = Number.NEGATIVE_INFINITY

  return {
    append(commands: AnyGerberCommand[]) {
      edgeCuts.push(...commands)
      for (const command of commands) {
        if (command.command_code !== "D01" && command.command_code !== "D02")
          continue
        minX = Math.min(minX, command.x)
        minY = Math.min(minY, command.y)
        maxX = Math.max(maxX, command.x)
        maxY = Math.max(maxY, command.y)
      }
    },
    size() {
      if (![minX, minY, maxX, maxY].every(Number.isFinite)) return
      // Round the endpoints just as the Gerber writer does before subtracting.
      const coord = (mm: number) => Number(getGerberCoordinateWithPadding(mm))
      const X = (coord(maxX) - coord(minX)) / 1_000_000
      const Y = (coord(maxY) - coord(minY)) / 1_000_000
      if (X > 0 && Y > 0) return { X, Y }
    },
  }
}
