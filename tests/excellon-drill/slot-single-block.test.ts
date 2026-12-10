import { expect, test } from "bun:test"
import { convertSoupToExcellonDrillCommands } from "src/excellon-drill/convert-soup-to-excellon-drill-commands"
import { excellonDrill, stringifyExcellonDrill } from "src/excellon-drill"

test("a G85 slot with a start point is written as one block", () => {
  const output = stringifyExcellonDrill(
    excellonDrill()
      .add("G85", { start_x: -2.25, start_y: 0, x: 2.25, y: 0, width: 1.5 })
      .build(),
  )
  expect(output).toBe("X-2.2500Y0.0000G85X2.250Y0.000")
})

test("a G85 without a start point keeps the end-only form", () => {
  const output = stringifyExcellonDrill(
    excellonDrill().add("G85", { x: 2.25, y: 0, width: 1.5 }).build(),
  )
  expect(output).toBe("G85X2.250Y0.000")
})

test("pill NPTH slot exports no bare drill hit before G85", () => {
  const circuitJson: any[] = [
    {
      type: "pcb_board",
      pcb_board_id: "board",
      center: { x: 0, y: 0 },
      width: 10,
      height: 10,
    },
    {
      type: "pcb_hole",
      pcb_hole_id: "slot",
      hole_shape: "pill",
      hole_width: 4.5,
      hole_height: 1.5,
      x: 0,
      y: 0,
    },
  ]
  const lines = stringifyExcellonDrill(
    convertSoupToExcellonDrillCommands({ circuitJson, is_plated: false }),
  ).split("\n")
  const slotLines = lines.filter((line) => line.includes("G85"))
  expect(slotLines).toHaveLength(1)
  expect(slotLines[0]).toMatch(/^X-?[\d.]+Y-?[\d.]+G85X-?[\d.]+Y-?[\d.]+$/)
  const bareHits = lines.filter((line) => /^X-?[\d.]+Y-?[\d.]+$/.test(line))
  expect(bareHits).toHaveLength(0)
})
