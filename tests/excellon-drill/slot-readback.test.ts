import { expect, test } from "bun:test"
import type { AnyCircuitElement } from "circuit-json"
import {
  convertCircuitJsonToExcellonDrillCommands,
  excellonDrill,
  stringifyExcellonDrill,
} from "src/excellon-drill"
import {
  readExcellon,
  renderSlotReadback,
  slotCases,
} from "../fixtures/excellon-slot-readback"

const exportDrill = (
  hole: AnyCircuitElement,
  plated: boolean,
  flipY: boolean,
) =>
  stringifyExcellonDrill(
    convertCircuitJsonToExcellonDrillCommands({
      circuitJson: [hole],
      is_plated: plated,
      flip_y_axis: flipY,
    }),
  )

for (const flipY of [false, true]) {
  for (const slot of slotCases) {
    test(`${slot.name} is one slot without drill hits, flip_y_axis=${flipY}`, async () => {
      const parsed = await readExcellon(
        exportDrill(slot.hole, slot.plated, flipY),
      )
      expect(parsed.operations.map(({ op }) => op)).toEqual(["move", "int"])
      expect(parsed.diameters).toEqual([slot.diameter])
      for (const [index, expected] of [slot.start, slot.end].entries()) {
        expect(parsed.operations[index]!.coord.x).toBeCloseTo(expected.x, 4)
        expect(parsed.operations[index]!.coord.y).toBeCloseTo(
          expected.y * (flipY ? -1 : 1),
          4,
        )
      }
    })
  }

  test(`snapshots intended and independently read slots, flip_y_axis=${flipY}`, async () => {
    const drills = slotCases.map((slot) =>
      exportDrill(slot.hole, slot.plated, flipY),
    )
    await expect(await renderSlotReadback(drills, flipY)).toMatchSvgSnapshot(
      import.meta.path,
      flipY
        ? "excellon-slot-readback-flipped"
        : "excellon-slot-readback-normal",
    )
  })

  for (const plated of [false, true]) {
    test(`round drills remain single hits, plated=${plated}, flip_y_axis=${flipY}`, async () => {
      const hole: AnyCircuitElement = plated
        ? {
            type: "pcb_plated_hole",
            pcb_plated_hole_id: "round",
            shape: "circle",
            x: 3,
            y: -0.5,
            hole_diameter: 1.5,
            outer_diameter: 2,
            layers: ["top", "bottom"],
          }
        : {
            type: "pcb_hole",
            pcb_hole_id: "round",
            hole_shape: "circle",
            x: 3,
            y: -0.5,
            hole_diameter: 1.5,
          }
      const parsed = await readExcellon(exportDrill(hole, plated, flipY))
      expect(parsed.operations).toEqual([
        { op: "flash", coord: { x: 3, y: flipY ? 0.5 : -0.5 } },
      ])
      expect(parsed.diameters).toEqual([1.5])
    })
  }
}

test("the slot builder writes both endpoints in one block", () => {
  const commands = excellonDrill()
    .add("G85", {
      start: { x: -2.123456, y: 1.234567 },
      x: 2.987654,
      y: -1.876543,
      width: 1.5,
    })
    .build()
  expect(stringifyExcellonDrill(commands)).toBe(
    "X-2.1235Y1.2346G85X2.9877Y-1.8765",
  )
})

test("legacy end-only G85 calls keep their existing output", () => {
  const commands = excellonDrill()
    .add("G85", { x: 2.25, y: 0, width: 1.5 })
    .build()
  expect(stringifyExcellonDrill(commands)).toBe("G85X2.250Y0.000")
})

test("consecutive slots preserve separate round hits at their endpoints", async () => {
  const slot = slotCases[0]!
  const round: AnyCircuitElement = {
    type: "pcb_hole",
    pcb_hole_id: "round-start",
    hole_shape: "circle",
    x: -2.25,
    y: 0,
    hole_diameter: 1.5,
  }
  const commands = convertCircuitJsonToExcellonDrillCommands({
    circuitJson: [
      round,
      slot.hole,
      { ...slot.hole, pcb_hole_id: "second-slot", x: 8 } as AnyCircuitElement,
      { ...round, pcb_hole_id: "round-end", x: 2.25 },
    ],
    is_plated: false,
  })
  const parsed = await readExcellon(stringifyExcellonDrill(commands))
  expect(parsed.operations).toEqual([
    { op: "flash", coord: { x: -2.25, y: 0 } },
    { op: "move", coord: { x: -2.25, y: 0 } },
    { op: "int", coord: { x: 2.25, y: 0 } },
    { op: "move", coord: { x: 5.75, y: 0 } },
    { op: "int", coord: { x: 10.25, y: 0 } },
    { op: "flash", coord: { x: 2.25, y: 0 } },
  ])
})
