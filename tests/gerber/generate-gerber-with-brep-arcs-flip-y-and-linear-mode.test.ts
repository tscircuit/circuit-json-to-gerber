import { expect, test } from "bun:test"
import type { AnyCircuitElement, PcbCopperPour } from "circuit-json"
import gerberToSvg from "gerber-to-svg"
import { convertSoupToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import { stringifyGerberCommandLayers } from "src/gerber/stringify-gerber"

const renderSvg = (gerber: string) =>
  new Promise<string>((resolve, reject) => {
    gerberToSvg(gerber, {}, (err, svg) => {
      if (err) reject(err)
      else resolve(svg)
    })
  })

const parseViewBox = (svg: string) => {
  const match = svg.match(/\bviewBox="([^"]+)"/)
  expect(match).not.toBeNull()
  const [x, y, width, height] = match![1].split(/\s+/).map(Number)
  return { x, y, width, height }
}

const board: AnyCircuitElement = {
  type: "pcb_board",
  pcb_board_id: "board_1",
  center: { x: 0, y: 0 },
  width: 30,
  height: 30,
  material: "fr4",
  num_layers: 2,
  thickness: 1.6,
}

test("brep copper pour arcs mirror accurately under flip_y_axis", async () => {
  const quarterCircleBulge = Math.tan(Math.PI / 8)
  const circuitJson: AnyCircuitElement[] = [
    board,
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pour_brep_arcs",
      layer: "top",
      shape: "brep",
      source_net_id: "net_1",
      covered_with_solder_mask: false,
      brep_shape: {
        outer_ring: {
          vertices: [
            { x: 0, y: 0, bulge: quarterCircleBulge },
            { x: 10, y: 0 },
            { x: 10, y: 10, bulge: -0.3 },
            { x: 0, y: 10, bulge: quarterCircleBulge },
          ],
        },
        inner_rings: [
          {
            vertices: [
              { x: 3, y: 3, bulge: quarterCircleBulge },
              { x: 7, y: 3 },
              { x: 7, y: 7 },
              { x: 3, y: 7, bulge: quarterCircleBulge },
            ],
          },
        ],
      },
    } as PcbCopperPour,
  ]

  const normalCmds = convertSoupToGerberCommands(circuitJson, {
    flip_y_axis: false,
  })
  const flippedCmds = convertSoupToGerberCommands(circuitJson, {
    flip_y_axis: true,
  })

  const normalArcs = normalCmds.F_Cu.filter(
    (cmd) =>
      cmd.command_code === "D01" &&
      typeof cmd.i === "number" &&
      typeof cmd.j === "number",
  )
  const flippedArcs = flippedCmds.F_Cu.filter(
    (cmd) =>
      cmd.command_code === "D01" &&
      typeof cmd.i === "number" &&
      typeof cmd.j === "number",
  )

  expect(normalArcs.length).toBe(5)
  expect(flippedArcs.length).toBe(normalArcs.length)

  for (let idx = 0; idx < normalArcs.length; idx++) {
    const n = normalArcs[idx] as { x: number; y: number; i: number; j: number }
    const f = flippedArcs[idx] as { x: number; y: number; i: number; j: number }
    expect(f.x).toBeCloseTo(n.x, 6)
    expect(f.y).toBeCloseTo(-n.y, 6)
    expect(f.i).toBeCloseTo(n.i, 6)
    expect(f.j).toBeCloseTo(-n.j, 6)
  }

  const normalGerber = stringifyGerberCommandLayers(normalCmds)
  const flippedGerber = stringifyGerberCommandLayers(flippedCmds)

  for (const layerName of ["F_Cu", "F_Mask"] as const) {
    const normalBox = parseViewBox(await renderSvg(normalGerber[layerName]))
    const flippedBox = parseViewBox(await renderSvg(flippedGerber[layerName]))

    expect(flippedBox.x).toBeCloseTo(normalBox.x, 3)
    expect(flippedBox.width).toBeCloseTo(normalBox.width, 3)
    expect(flippedBox.height).toBeCloseTo(normalBox.height, 3)
    // Reflection across Y maps [y, y + height] to [-(y + height), -y]
    expect(flippedBox.y).toBeCloseTo(-(normalBox.y + normalBox.height), 3)
  }
})

test("pcb_silkscreen_graphic arcs mirror accurately under flip_y_axis", async () => {
  const quarterCircleBulge = Math.tan(Math.PI / 8)
  const circuitJson: AnyCircuitElement[] = [
    board,
    {
      type: "pcb_silkscreen_graphic",
      pcb_silkscreen_graphic_id: "silk_brep_arcs",
      pcb_component_id: "c0",
      layer: "top",
      brep_shape: {
        outer_ring: {
          vertices: [
            { x: -4, y: -2, bulge: quarterCircleBulge },
            { x: 4, y: -2 },
            { x: 4, y: 4 },
            { x: -4, y: 4, bulge: quarterCircleBulge },
          ],
        },
        inner_rings: [],
      },
    } as unknown as AnyCircuitElement,
  ]

  const normalGerber = stringifyGerberCommandLayers(
    convertSoupToGerberCommands(circuitJson, { flip_y_axis: false }),
  )
  const flippedGerber = stringifyGerberCommandLayers(
    convertSoupToGerberCommands(circuitJson, { flip_y_axis: true }),
  )

  const normalBox = parseViewBox(await renderSvg(normalGerber.F_SilkScreen))
  const flippedBox = parseViewBox(await renderSvg(flippedGerber.F_SilkScreen))

  expect(flippedBox.x).toBeCloseTo(normalBox.x, 3)
  expect(flippedBox.width).toBeCloseTo(normalBox.width, 3)
  expect(flippedBox.height).toBeCloseTo(normalBox.height, 3)
  expect(flippedBox.y).toBeCloseTo(-(normalBox.y + normalBox.height), 3)
})

test("circular brep copper pour restores linear interpolation (G01) before subsequent traces and pours", async () => {
  const circuitJson: AnyCircuitElement[] = [
    board,
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pour_circle",
      layer: "top",
      shape: "brep",
      source_net_id: "net_1",
      covered_with_solder_mask: true,
      brep_shape: {
        outer_ring: {
          vertices: [
            { x: 0, y: 0, bulge: 1 },
            { x: 10, y: 0, bulge: 1 },
          ],
        },
        inner_rings: [],
      },
    } as PcbCopperPour,
    {
      type: "pcb_copper_pour",
      pcb_copper_pour_id: "pour_rect_after",
      layer: "top",
      shape: "rect",
      source_net_id: "net_2",
      covered_with_solder_mask: true,
      center: { x: -6, y: -6 },
      width: 4,
      height: 4,
    } as PcbCopperPour,
    {
      type: "pcb_trace",
      pcb_trace_id: "trace_after_circle_pour",
      route: [
        { route_type: "wire", x: -10, y: 0, width: 0.5, layer: "top" },
        { route_type: "wire", x: -2, y: 5, width: 0.5, layer: "top" },
      ],
    },
  ]

  const gerberOutput = stringifyGerberCommandLayers(
    convertSoupToGerberCommands(circuitJson, { flip_y_axis: true }),
  )

  // G01* must be restored after the circular brep ring ends in G02*/G03*
  expect(gerberOutput.F_Cu).toMatch(/G0[23]\*\nX[^\n]+D01\*\nG01\*\nG37\*/)

  const svg = await renderSvg(gerberOutput.F_Cu)
  // Without restoring G01*, gerber-to-svg emits a degenerate zero-radius arc
  // (`A 0 0 ...`) for the subsequent linear trace and rectangle edges.
  expect(svg).not.toContain("A 0 0")
  expect(svg).toContain("M -10000 0 -2000 -5000")

  await expect(gerberOutput).toMatchGerberLayerSnapshots(
    import.meta.path,
    "brep-arcs-flip-y-and-linear-mode",
    ["F_Cu"],
  )
})
