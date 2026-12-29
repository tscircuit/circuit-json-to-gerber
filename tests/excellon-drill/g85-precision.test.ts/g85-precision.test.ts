import { expect, test } from "bun:test"
import { excellonDrill } from "src/excellon-drill/excellon-drill-builder"
import { stringifyExcellonDrill } from "src/excellon-drill/stringify-excellon-drill"

test("end-only G85 keeps the same endpoint as a full slot in inch mode", () => {
  const end = { x: 4.9197, y: -2.9724, width: 0.0394 }
  const commands = excellonDrill()
    .add("unit_format", { unit: "INCH" })
    .add("G85", end)
    .add("G85", { start: { x: 4, y: 0 }, ...end })
    .build()

  expect(stringifyExcellonDrill(commands).split("\n")).toEqual([
    "INCH",
    "G85X4.9197Y-2.9724",
    "X4.0000Y0.0000G85X4.9197Y-2.9724",
  ])
})

test("end-only G85 rounds once and keeps three places on the other axis", () => {
  const commands = excellonDrill()
    .add("G85", { x: 0.00039, y: -1.25, width: 0.03 })
    .add("G85", { x: 2.25, y: 0, width: 1.5 })
    .build()

  expect(stringifyExcellonDrill(commands)).toBe(
    "G85X0.0004Y-1.250\nG85X2.250Y0.000",
  )
})
