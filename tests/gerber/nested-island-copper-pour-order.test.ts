import { expect, test } from "bun:test"
import type { AnyCircuitElement, PcbCopperPour } from "circuit-json"
import { convertSoupToGerberCommands } from "src/gerber/convert-soup-to-gerber-commands"
import { orderCopperPoursOuterFirst } from "src/gerber/convert-soup-to-gerber-commands/orderCopperPoursOuterFirst"
import { stringifyGerberCommandLayers } from "src/gerber/stringify-gerber"

const rectRing = (minX: number, minY: number, maxX: number, maxY: number) => ({
  vertices: [
    { x: maxX, y: maxY },
    { x: minX, y: maxY },
    { x: minX, y: minY },
    { x: maxX, y: minY },
  ],
})

test("enclosing BRep pour LPC cutout is emitted before nested island pour declared earlier", () => {
  const islandPour: PcbCopperPour = {
    type: "pcb_copper_pour",
    pcb_copper_pour_id: "pour_v3_3_island",
    layer: "top",
    shape: "brep",
    source_net_id: "net_v3_3",
    covered_with_solder_mask: false,
    brep_shape: {
      outer_ring: rectRing(-4, -4, 4, 4),
      inner_rings: [],
    },
  }

  const enclosingGndPour: PcbCopperPour = {
    type: "pcb_copper_pour",
    pcb_copper_pour_id: "pour_gnd_outer",
    layer: "top",
    shape: "brep",
    source_net_id: "net_gnd",
    covered_with_solder_mask: false,
    brep_shape: {
      outer_ring: rectRing(-15, -15, 15, 15),
      inner_rings: [rectRing(-6, -6, 6, 6)],
    },
  }

  const circuitJson: AnyCircuitElement[] = [
    {
      type: "pcb_board",
      pcb_board_id: "board_1",
      center: { x: 0, y: 0 },
      width: 34,
      height: 34,
      material: "fr4",
      num_layers: 2,
      thickness: 1.6,
    },
    // Island declared BEFORE enclosing outer plane
    islandPour,
    enclosingGndPour,
  ]

  const gerberOutput = stringifyGerberCommandLayers(
    convertSoupToGerberCommands(circuitJson),
  )

  for (const gerber of [gerberOutput.F_Cu, gerberOutput.F_Mask]) {
    expect(gerber).toBeDefined()
    const clearIndex = gerber!.indexOf("%LPC*%")
    const darkAfterClearIndex = gerber!.indexOf("%LPD*%", clearIndex)
    // Island coordinate X-04000000Y-04000000 (or X004000000Y004000000 -> 4mm)
    const islandRegionIndex = gerber!.indexOf("G36*", darkAfterClearIndex)

    expect(clearIndex).toBeGreaterThan(-1)
    expect(darkAfterClearIndex).toBeGreaterThan(clearIndex)
    expect(islandRegionIndex).toBeGreaterThan(darkAfterClearIndex)
    // Verify island vertex (4mm = 004000000 in 4.6 format) is plotted after %LPD*%
    expect(gerber!.slice(islandRegionIndex)).toContain("X004000000Y004000000")
  }
})

test("orderCopperPoursOuterFirst handles rect, polygon, multi-level nesting, and preserves unrelated order", () => {
  const innerRect: PcbCopperPour = {
    type: "pcb_copper_pour",
    pcb_copper_pour_id: "inner_rect",
    layer: "top",
    shape: "rect",
    covered_with_solder_mask: true,
    center: { x: 0, y: 0 },
    width: 4,
    height: 4,
    rotation: 0,
  }

  const middleBrep: PcbCopperPour = {
    type: "pcb_copper_pour",
    pcb_copper_pour_id: "middle_brep",
    layer: "top",
    shape: "brep",
    covered_with_solder_mask: true,
    brep_shape: {
      outer_ring: rectRing(-8, -8, 8, 8),
      inner_rings: [rectRing(-5, -5, 5, 5)],
    },
  }

  const outerBrep: PcbCopperPour = {
    type: "pcb_copper_pour",
    pcb_copper_pour_id: "outer_brep",
    layer: "top",
    shape: "brep",
    covered_with_solder_mask: true,
    brep_shape: {
      outer_ring: rectRing(-20, -20, 20, 20),
      inner_rings: [rectRing(-10, -10, 10, 10)],
    },
  }

  const separatePolygon: PcbCopperPour = {
    type: "pcb_copper_pour",
    pcb_copper_pour_id: "separate_poly",
    layer: "top",
    shape: "polygon",
    covered_with_solder_mask: true,
    points: [
      { x: 30, y: 0 },
      { x: 35, y: 0 },
      { x: 32, y: 5 },
    ],
  }

  // Declared innermost -> separate -> middle -> outer
  const ordered = orderCopperPoursOuterFirst([
    innerRect,
    separatePolygon,
    middleBrep,
    outerBrep,
  ])

  const ids = ordered.map((p) => p.pcb_copper_pour_id)
  // separate_poly has no dependency and keeps its early position;
  // nested chain is strictly outer -> middle -> inner
  expect(ids.indexOf("outer_brep")).toBeLessThan(ids.indexOf("middle_brep"))
  expect(ids.indexOf("middle_brep")).toBeLessThan(ids.indexOf("inner_rect"))
  expect(ids).toEqual([
    "separate_poly",
    "outer_brep",
    "middle_brep",
    "inner_rect",
  ])
})
