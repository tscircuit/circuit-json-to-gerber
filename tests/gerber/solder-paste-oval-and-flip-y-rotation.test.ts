import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import { convertCircuitJsonToGerberCommands } from "src/gerber"

const getRegionBounds = (
  commands: ReturnType<typeof convertCircuitJsonToGerberCommands>["F_Paste"],
) => {
  const xs: number[] = []
  const ys: number[] = []
  let inRegion = false

  for (const cmd of commands) {
    if (cmd.command_code === "G36") {
      inRegion = true
      continue
    }
    if (cmd.command_code === "G37") {
      inRegion = false
      continue
    }
    if (
      inRegion &&
      (cmd.command_code === "D01" || cmd.command_code === "D02")
    ) {
      xs.push(cmd.x)
      ys.push(cmd.y)
    }
  }

  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minY: Math.min(...ys),
    maxY: Math.max(...ys),
  }
}

test("oval solder paste honors rotation and Y reflection", () => {
  const circuitJson: AnyCircuitElement[] = [
    {
      type: "pcb_board",
      pcb_board_id: "board_1",
      center: { x: 0, y: 0 },
      width: 20,
      height: 20,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    {
      type: "pcb_plated_hole",
      pcb_plated_hole_id: "hole_1",
      shape: "oval",
      x: 2,
      y: 3,
      outer_width: 4,
      outer_height: 1.5,
      hole_width: 3,
      hole_height: 0.8,
      ccw_rotation: 90,
      layers: ["top", "bottom"],
    },
    {
      type: "pcb_solder_paste",
      pcb_solder_paste_id: "paste_1",
      shape: "oval",
      x: 2,
      y: 3,
      width: 4,
      height: 1.5,
      layer: "top",
    } as AnyCircuitElement,
  ]

  const unflipped = convertCircuitJsonToGerberCommands(circuitJson, {
    flip_y_axis: false,
  })
  const unflippedBounds = getRegionBounds(unflipped.F_Paste)
  // 90° rotation swaps width (4) and height (1.5)
  expect(unflippedBounds.maxX - unflippedBounds.minX).toBeCloseTo(1.5, 2)
  expect(unflippedBounds.maxY - unflippedBounds.minY).toBeCloseTo(4, 2)

  const flipped = convertCircuitJsonToGerberCommands(circuitJson, {
    flip_y_axis: true,
  })
  const flippedBounds = getRegionBounds(flipped.F_Paste)
  expect(flippedBounds.maxX - flippedBounds.minX).toBeCloseTo(1.5, 2)
  expect(flippedBounds.maxY - flippedBounds.minY).toBeCloseTo(4, 2)
  expect((flippedBounds.minY + flippedBounds.maxY) / 2).toBeCloseTo(-3, 2)
})

test("rectangular solder paste negates load_rotation when flip_y_axis is enabled", () => {
  const circuitJson: AnyCircuitElement[] = [
    {
      type: "pcb_board",
      pcb_board_id: "board_1",
      center: { x: 0, y: 0 },
      width: 20,
      height: 20,
      thickness: 1.6,
      num_layers: 2,
      material: "fr4",
    },
    {
      type: "pcb_plated_hole",
      pcb_plated_hole_id: "hole_1",
      shape: "pill",
      x: 1,
      y: 2,
      outer_width: 3,
      outer_height: 1.2,
      hole_width: 2,
      hole_height: 0.6,
      ccw_rotation: 45,
      layers: ["top", "bottom"],
    },
    {
      type: "pcb_solder_paste",
      pcb_solder_paste_id: "paste_1",
      shape: "rect",
      x: 1,
      y: 2,
      width: 2.5,
      height: 1,
      layer: "top",
    },
  ]

  const unflipped = convertCircuitJsonToGerberCommands(circuitJson, {
    flip_y_axis: false,
  })
  const unflippedRotations = unflipped.F_Paste.filter(
    (cmd) => cmd.command_code === "LR",
  ).map((cmd) => cmd.rotation_degrees)
  expect(unflippedRotations).toEqual([45, 0])

  const flipped = convertCircuitJsonToGerberCommands(circuitJson, {
    flip_y_axis: true,
  })
  const flippedRotations = flipped.F_Paste.filter(
    (cmd) => cmd.command_code === "LR",
  ).map((cmd) => cmd.rotation_degrees)
  expect(flippedRotations).toEqual([-45, 0])
})
