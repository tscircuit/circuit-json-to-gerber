import { expect, test } from "bun:test"
import type { AnyCircuitElement, PcbCopperPour } from "circuit-json"
import gerberToSvg from "gerber-to-svg"
import { convertSoupToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import { stringifyGerberCommandLayers } from "src/gerber/stringify-gerber"

const renderSvg = (gerber: string, id: string) =>
  new Promise<string>((resolve, reject) => {
    gerberToSvg(gerber, { id }, (error, svg) => {
      if (error) reject(error)
      else resolve(svg)
    })
  })

const parseViewBox = (svg: string) => {
  const match = svg.match(/\bviewBox="([^"]+)"/)
  if (!match) throw new Error("SVG has no viewBox")
  const [x, y, width, height] = match[1].split(/\s+/).map(Number)
  return { minX: x, minY: y, maxX: x + width, maxY: y + height, width, height }
}

test("resets linear interpolation (G01) after a brep pour ending on a circular arc", async () => {
  const circuitJson: AnyCircuitElement[] = [
    {
      type: "pcb_board",
      pcb_board_id: "board1",
      center: { x: 0, y: 0 },
      width: 30,
      height: 20,
      material: "fr4",
      num_layers: 2,
      thickness: 1.6,
    },
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "circular_pour",
      layer: "top",
      shape: "brep",
      covered_with_solder_mask: true,
      source_net_id: "net1",
      brep_shape: {
        outer_ring: {
          vertices: [
            { x: -10, y: 0, bulge: 1 },
            { x: -4, y: 0, bulge: 1 },
          ],
        },
        inner_rings: [],
      },
    } as PcbCopperPour,
    {
      type: "pcb_trace",
      pcb_trace_id: "trace1",
      route: [
        { route_type: "wire", x: 0, y: -4, width: 0.5, layer: "top" },
        { route_type: "wire", x: 10, y: 4, width: 0.5, layer: "top" },
      ],
    },
  ]

  const gerberOutput = stringifyGerberCommandLayers(
    convertSoupToGerberCommands(circuitJson),
  )

  // Modal G01* must be restored before subsequent straight traces/pads draw.
  expect(gerberOutput.F_Cu).toMatch(/G01\*\nG37\*/)

  const svg = await renderSvg(gerberOutput.F_Cu, "brep-arc-g01")
  // Before the fix, gerber-to-svg emitted a degenerate zero-radius arc `A 0 0` for trace1.
  expect(svg).not.toContain("A 0 0")
  expect(svg).toContain("M 0 -4000 10000 4000")
})

test("mirrors brep arc center offset J correctly when flip_y_axis is true", async () => {
  const circuitJson: AnyCircuitElement[] = [
    {
      type: "pcb_board",
      pcb_board_id: "board1",
      center: { x: 0, y: 0 },
      width: 20,
      height: 20,
      material: "fr4",
      num_layers: 2,
      thickness: 1.6,
    },
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "arc_pour",
      layer: "top",
      shape: "brep",
      covered_with_solder_mask: true,
      source_net_id: "net1",
      brep_shape: {
        outer_ring: {
          vertices: [
            { x: 0, y: 0, bulge: Math.tan(Math.PI / 8) },
            { x: 4, y: 0 },
            { x: 4, y: 4 },
            { x: 0, y: 4 },
          ],
        },
        inner_rings: [],
      },
    } as PcbCopperPour,
  ]

  const unflipped = stringifyGerberCommandLayers(
    convertSoupToGerberCommands(circuitJson, { flip_y_axis: false }),
  )
  const flipped = stringifyGerberCommandLayers(
    convertSoupToGerberCommands(circuitJson, { flip_y_axis: true }),
  )

  // Unflipped: CW (G02) with center offset I=-2mm, J=+2mm.
  expect(unflipped.F_Cu).toContain(
    "G02*\nX000000000Y000000000I-02000000J002000000D01*",
  )
  // Flipped across Y=0: CCW (G03) with center offset I=-2mm, J=-2mm.
  expect(flipped.F_Cu).toContain(
    "G03*\nX000000000Y000000000I-02000000J-02000000D01*",
  )

  const unflippedBox = parseViewBox(
    await renderSvg(unflipped.F_Cu, "unflipped"),
  )
  const flippedBox = parseViewBox(await renderSvg(flipped.F_Cu, "flipped"))

  // Reflected geometry must preserve identical width and height (before the fix,
  // double-negating bulge turned the 90° arc into a giant 270° loop ~8.83mm tall).
  expect(flippedBox.width).toBeCloseTo(unflippedBox.width, 0)
  expect(flippedBox.height).toBeCloseTo(unflippedBox.height, 0)
  expect(flippedBox.minX).toBeCloseTo(unflippedBox.minX, 0)
  expect(flippedBox.maxX).toBeCloseTo(unflippedBox.maxX, 0)
})
