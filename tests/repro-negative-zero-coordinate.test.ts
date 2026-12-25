import { expect, test } from "bun:test"
import { gerberBuilder } from "src/gerber/gerber-builder"
import { stringifyGerberCommands } from "src/gerber/stringify-gerber"
import { getGerberCoordinateWithPadding } from "src/gerber/stringify-gerber/get-gerber-coordinate-with-padding"

test("repro: tiny negative coordinates serialize as -00000000", () => {
  // Values whose scaled nanometer string rounds to "-0" keep the minus sign
  // because padding checks `coordinate_um < 0` on the pre-rounded float.
  expect(getGerberCoordinateWithPadding(-1e-7)).toBe("-00000000")
  expect(getGerberCoordinateWithPadding(-4.9e-7)).toBe("-00000000")

  const commands = gerberBuilder()
    .add("flash_operation", { x: -1e-16, y: 0 })
    .build()
  expect(stringifyGerberCommands(commands)).toBe("X-00000000Y000000000D03*")
})
