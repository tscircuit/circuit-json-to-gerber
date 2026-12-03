import type { AnyGerberCommand } from "src/gerber/any_gerber_command"

export const extractEdgeCutsLoops = (
  commands: AnyGerberCommand[],
): Array<{ points: Array<{ x: number; y: number }>; signedArea: number }> => {
  const rawLoops: Array<Array<{ x: number; y: number }>> = []
  let current: Array<{ x: number; y: number }> = []
  for (const cmd of commands) {
    if (cmd.command_code === "D02") {
      if (current.length >= 3) {
        rawLoops.push(current)
      }
      current = [{ x: cmd.x, y: cmd.y }]
    } else if (cmd.command_code === "D01") {
      current.push({ x: cmd.x, y: cmd.y })
    }
  }
  if (current.length >= 3) {
    rawLoops.push(current)
  }

  return rawLoops.map((points) => {
    let area2 = 0
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i]!
      const b = points[i + 1]!
      area2 += a.x * b.y - b.x * a.y
    }
    return { points, signedArea: area2 / 2 }
  })
}
