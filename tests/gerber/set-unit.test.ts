import { expect, test } from "bun:test"
import { gerberBuilder, stringifyGerberCommands } from "src/index"

test("set_unit emits uppercase MO unit tokens for inches and millimeters", () => {
  const inchCommands = gerberBuilder().add("set_unit", { unit: "in" }).build()
  expect(stringifyGerberCommands(inchCommands)).toBe("%MOIN*%")

  const mmCommands = gerberBuilder().add("set_unit", { unit: "MM" }).build()
  expect(stringifyGerberCommands(mmCommands)).toBe("%MOMM*%")
})
