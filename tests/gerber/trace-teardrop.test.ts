import { expect, test } from "bun:test"
import { pcb_trace, pcb_smtpad } from "circuit-json"
import {
  convertCircuitJsonToGerberCommands,
  convertCircuitJsonToGerberFiles,
} from "src/index"
import { renderGerberFileSvg } from "../fixtures/render-gerber-file-svg"

test("quadratic teardrop at C2 on an autorouted AS5600 board", async () => {
  // Last three route points and the destination pad from the autorouter.
  const trace = pcb_trace.parse({
    type: "pcb_trace",
    pcb_trace_id: "pcb_trace_0",
    route: [
      { route_type: "wire", layer: "top", x: -4.099976, y: -2.6, width: 0.15 },
      {
        route_type: "wire",
        layer: "top",
        x: -5.451449559632418,
        y: -3.9514735596324178,
        width: 0.15,
        start_width: 0.15,
        end_width: 0.63999872,
        width_interpolation_mode: "quadratic",
      },
      { route_type: "wire", layer: "top", x: -6.299976, y: -4.8, width: 0.15 },
    ],
  })
  const pad = pcb_smtpad.parse({
    type: "pcb_smtpad",
    pcb_smtpad_id: "pcb_smtpad_16",
    pcb_component_id: "pcb_component_3",
    layer: "top",
    shape: "rect",
    width: 0.7999984,
    height: 0.8999982,
    x: -6.299976,
    y: -4.8,
    port_hints: ["pin2"],
  })
  const files = convertCircuitJsonToGerberFiles([trace, pad])
  const { svg } = await renderGerberFileSvg(files["F_Cu.gbr"]!, "c2", "#c83434")
  const copper = svg.replace(
    /width="[^"]+" height="[^"]+"/,
    'x="20" y="52" width="380" height="380"',
  )
  await expect(`<svg xmlns="http://www.w3.org/2000/svg" width="420" height="452" viewBox="0 0 420 452">
    <rect width="100%" height="100%" fill="white"/>
    <text x="20" y="30" font-family="sans-serif" font-size="17">C2 widens from 0.15 to 0.64 mm</text>
    ${copper}
  </svg>`).toMatchSvgSnapshot(import.meta.path, "trace-teardrop")
})

test("maximum width of a linear taper in exported copper", async () => {
  const trace = pcb_trace.parse({
    type: "pcb_trace",
    pcb_trace_id: "pcb_trace_0",
    route: [
      {
        route_type: "wire",
        layer: "top",
        x: 0,
        y: 0,
        width: 0.2,
        start_width: 0.2,
        end_width: 1.2,
        width_interpolation_mode: "linear",
      },
      { route_type: "wire", layer: "top", x: 4, y: 0, width: 1.2 },
    ],
  })
  const files = convertCircuitJsonToGerberFiles([trace])
  const { viewBox } = await renderGerberFileSvg(
    files["F_Cu.gbr"]!,
    "taper",
    "red",
  )
  // The plot height in microns measures the widest part of this horizontal trace.
  expect(viewBox[3] / 1000).toBeCloseTo(1.2, 3)
})

test("quadratic copper follows the same curve in either routing direction", () => {
  // Normalize the length to 1 mm so x is the distance fraction from the narrow end.
  const narrow = {
    route_type: "wire",
    layer: "bottom",
    x: 0,
    y: 0,
    width: 0.15,
  }
  const wide = { ...narrow, x: 1, width: 0.64 }
  for (const [start, end] of [
    [narrow, wide],
    [wide, narrow],
  ]) {
    const trace = pcb_trace.parse({
      type: "pcb_trace",
      pcb_trace_id: "taper",
      route: [
        {
          ...start,
          start_width: start.width,
          end_width: end.width,
          width_interpolation_mode: "quadratic",
        },
        end,
      ],
    })
    const { B_Cu } = convertCircuitJsonToGerberCommands([trace])
    const edge = B_Cu.filter(
      (c) => c.command_code === "D01" || c.command_code === "D02",
    )
    expect(edge.some((p) => p.x > 0 && p.x < 1)).toBe(true)
    for (const { x, y } of edge) {
      expect(2 * Math.abs(y)).toBeCloseTo(0.15 + 0.49 * x * x, 5)
    }
  }
})
