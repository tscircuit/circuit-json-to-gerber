import type { PcbTraceRoutePointWire } from "circuit-json"

type Point = { x: number; y: number }

export function getTaperOutline(start: PcbTraceRoutePointWire, end: Point) {
  const from = start.start_width
  const to = start.end_width
  const mode = start.width_interpolation_mode
  if (!mode || from == null || to == null || from === to) return null

  const dx = end.x - start.x
  const dy = end.y - start.y
  const length = Math.hypot(dx, dy)
  const nx = -dy / length
  const ny = dx / length
  const delta = Math.abs(to - from)
  // Keep quadratic edges within 0.001 mm of the curve. Linear edges need one segment.
  const steps =
    mode === "quadratic" ? Math.ceil(Math.sqrt(delta / (8 * 0.001))) : 1
  const left: Point[] = []
  const right: Point[] = []

  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    // Measure from the narrow end so reversing the route preserves the curve.
    const u = from < to ? t : 1 - t
    const progress = mode === "quadratic" ? u * u : u
    const halfWidth = (Math.min(from, to) + delta * progress) / 2
    const x = start.x + dx * t
    const y = start.y + dy * t
    left.push({ x: x + nx * halfWidth, y: y + ny * halfWidth })
    right.push({ x: x - nx * halfWidth, y: y - ny * halfWidth })
  }
  return [...left, ...right.reverse()]
}
