import { expect, test } from "bun:test"
import type { AnyCircuitElement, LayerRef } from "circuit-json"
import {
  convertCircuitJsonToExcellonDrillCommands,
  stringifyExcellonDrill,
} from "src/excellon-drill"

const roundHole = (x: number, diameter: number) => ({
  type: "pcb_plated_hole" as const,
  pcb_plated_hole_id: `hole-${x}`,
  shape: "circle" as const,
  x,
  y: 1,
  hole_diameter: diameter,
  outer_diameter: diameter + 0.4,
  layers: ["top", "bottom"] as LayerRef[],
})

test("interleaved tools preserve first-use order and keep slots with their drill", () => {
  const circuitJson: AnyCircuitElement[] = [
    roundHole(1, 0.8),
    {
      type: "pcb_via",
      pcb_via_id: "via",
      x: 2,
      y: 2,
      hole_diameter: 0.8,
      outer_diameter: 1.2,
      layers: ["top", "bottom"],
    },
    roundHole(3, 0.5),
    {
      type: "pcb_plated_hole",
      pcb_plated_hole_id: "slot",
      shape: "pill",
      x: 4,
      y: 3,
      outer_width: 3.2,
      outer_height: 1.2,
      hole_width: 2.8,
      hole_height: 0.8,
      ccw_rotation: 0,
      layers: ["top", "bottom"],
    },
    roundHole(5, 0.8),
  ]
  const commands = convertCircuitJsonToExcellonDrillCommands({
    circuitJson,
    is_plated: true,
    flip_y_axis: true,
  })
  const drill = stringifyExcellonDrill(commands)
  expect(drill.slice(drill.indexOf("; #@! TA.AperFunction"))).toBe(
    `; #@! TA.AperFunction,Plated,PTH,ComponentDrill
T10C0.800000
; #@! TA.AperFunction,Plated,PTH,ViaDrill
T11C0.800000
; #@! TA.AperFunction,Plated,PTH,ComponentDrill
T12C0.500000
%
G90
G05
T10
X1.0000Y-1.0000
X3.0000Y-3.0000G85X5.0000Y-3.0000
X5.0000Y-1.0000
T11
X2.0000Y-2.0000
T12
X3.0000Y-1.0000
M30`,
  )
})

test("adding tool diameters does not rescan each hole's layer span", () => {
  const countLayerReads = (diameters: number[]) => {
    let reads = 0
    const circuitJson = diameters.map((diameter, index) => ({
      ...roundHole(index, diameter),
      get layers(): LayerRef[] {
        reads++
        return ["top", "bottom"]
      },
    }))
    const commands = convertCircuitJsonToExcellonDrillCommands({
      circuitJson,
      is_plated: true,
    })
    expect(commands.filter((c) => c.command_code === "drill_at")).toHaveLength(
      diameters.length,
    )
    return reads
  }

  const oneTool = countLayerReads([0.3, 0.3, 0.3, 0.3])
  expect(countLayerReads([0.3, 0.4, 0.5, 0.6])).toBeLessThanOrEqual(oneTool)
})
