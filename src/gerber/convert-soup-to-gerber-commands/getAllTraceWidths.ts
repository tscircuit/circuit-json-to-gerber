import type { AnyCircuitElement, LayerRef, PCBTrace } from "circuit-json"

export function getAllTraceWidths(
  soup: AnyCircuitElement[],
): Record<LayerRef, number[]> {
  const pcb_traces = soup.filter(
    (elm): elm is PCBTrace => elm.type === "pcb_trace",
  )

  const widths = new Map<LayerRef, Set<number>>()
  const addWidth = (layer: LayerRef, width: number) => {
    if (!Number.isFinite(width) || width <= 0) return
    let layerWidths = widths.get(layer)
    if (!layerWidths) {
      layerWidths = new Set<number>()
      widths.set(layer, layerWidths)
    }
    layerWidths.add(width)
  }

  for (const trace of pcb_traces) {
    for (const segment of trace.route) {
      if (segment.route_type === "wire") {
        addWidth(segment.layer, segment.width)
      } else if (segment.route_type === "through_pad") {
        for (const layer of [segment.start_layer, segment.end_layer]) {
          if (typeof layer === "string" && typeof segment.width === "number") {
            addWidth(layer as LayerRef, segment.width)
          }
        }
      }
    }
  }

  return Object.fromEntries(
    Array.from(widths.entries()).map(([layer, layerWidths]) => [
      layer,
      Array.from(layerWidths),
    ]),
  ) as Record<LayerRef, number[]>
}
