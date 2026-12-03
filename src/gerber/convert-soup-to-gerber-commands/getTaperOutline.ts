import type { PcbTraceRoutePointWire } from "circuit-json"

type Point = { x: number; y: number }
type Taper = PcbTraceRoutePointWire & {
  start_width: number
  end_width: number
  width_interpolation_mode: "linear" | "quadratic"
}

export const isTaper = (wire: PcbTraceRoutePointWire): wire is Taper =>
  wire.start_width !== undefined &&
  wire.end_width !== undefined &&
  wire.width_interpolation_mode !== undefined &&
  wire.start_width !== wire.end_width

export function getTaperOutline(start: Taper, end: Point) {
  const dx = end.x - start.x
  const dy = end.y - start.y
  const length = Math.hypot(dx, dy)
  const nx = -dy / length
  const ny = dx / length
  const delta = start.end_width - start.start_width
  const quadratic = start.width_interpolation_mode === "quadratic"
  // A quadratic edge deviates from each chord by at most |delta| / (8 * steps²).
  const tolerance = 0.001 // mm
  const steps = quadratic
    ? Math.ceil(Math.sqrt(Math.abs(delta) / (8 * tolerance)))
    : 1
  const left: Point[] = []
  const right: Point[] = []

  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    // A teardrop curves outward from the narrow end in either routing direction.
    const u = delta > 0 ? t : 1 - t
    const width = quadratic
      ? Math.min(start.start_width, start.end_width) + Math.abs(delta) * u * u
      : start.start_width + delta * t
    const x = start.x + dx * t
    const y = start.y + dy * t
    left.push({ x: x + (nx * width) / 2, y: y + (ny * width) / 2 })
    right.push({ x: x - (nx * width) / 2, y: y - (ny * width) / 2 })
  }
  return [...left, ...right.reverse()]
}
