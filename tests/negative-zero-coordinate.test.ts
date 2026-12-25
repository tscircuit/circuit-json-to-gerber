import { expect, test } from "bun:test"
import { gerberBuilder } from "src/gerber/gerber-builder"
import { stringifyGerberCommands } from "src/gerber/stringify-gerber"
import { getGerberCoordinateWithPadding } from "src/gerber/stringify-gerber/get-gerber-coordinate-with-padding"

test("normalizes tiny negative coordinates to positive zero", () => {
  expect(getGerberCoordinateWithPadding(-1e-7)).toBe("000000000")
  expect(getGerberCoordinateWithPadding(-4.9e-7)).toBe("000000000")
  expect(getGerberCoordinateWithPadding(-0)).toBe("000000000")
  expect(getGerberCoordinateWithPadding(-5e-7)).toBe("-00000001")
  expect(getGerberCoordinateWithPadding(-1)).toBe("-01000000")
  expect(getGerberCoordinateWithPadding(110.55)).toBe("110550000")
  expect(getGerberCoordinateWithPadding(-110.55)).toBe("-110550000")

  const commands = gerberBuilder()
    .add("flash_operation", { x: -1e-16, y: 0 })
    .build()
  expect(stringifyGerberCommands(commands)).toBe("X000000000Y000000000D03*")
})
