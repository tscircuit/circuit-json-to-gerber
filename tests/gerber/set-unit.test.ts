import { expect, test } from "bun:test"
import { gerberBuilder, stringifyGerberCommands } from "src/gerber"

test("set_unit writes the uppercase Gerber inch token", () => {
  const commands = gerberBuilder().add("set_unit", { unit: "in" }).build()
  expect(stringifyGerberCommands(commands)).toBe("%MOIN*%")
})

test("set_unit preserves the Gerber millimeter token", () => {
  const commands = gerberBuilder().add("set_unit", { unit: "MM" }).build()
  expect(stringifyGerberCommands(commands)).toBe("%MOMM*%")
})
