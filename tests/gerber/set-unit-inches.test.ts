import { expect, test } from "bun:test"
import { set_unit } from "src/gerber/commands/set_unit"

// Gerber X2 (2021.02) section 4.2.1: the unit mode command is %MOMM*% or
// %MOIN*%. The unit token is upper case, so an inch file must never be
// written as %MOin*%.
test("set_unit writes the upper-case unit token the Gerber spec requires", () => {
  expect(set_unit.stringify({ command_code: "MO", unit: "MM" })).toBe(
    "%MOMM*%",
  )
  expect(set_unit.stringify({ command_code: "MO", unit: "in" })).toBe(
    "%MOIN*%",
  )
  expect(set_unit.stringify({ command_code: "MO", unit: "IN" })).toBe(
    "%MOIN*%",
  )
  expect(set_unit.stringify({ command_code: "MO", unit: "mm" })).toBe(
    "%MOMM*%",
  )
})
