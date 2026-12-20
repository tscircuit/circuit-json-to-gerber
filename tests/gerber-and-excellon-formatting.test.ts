import { describe, expect, test } from "bun:test"
import { define_tool } from "src/excellon-drill/commands/define_tool"
import { drill_at } from "src/excellon-drill/commands/drill_at"
import { comment } from "src/gerber/commands/comment"
import { format_specification } from "src/gerber/commands/format_specification"
import { getAllTraceWidths } from "src/gerber/convert-soup-to-gerber-commands/getAllTraceWidths"
import { getGerberCoordinateWithPadding } from "src/gerber/stringify-gerber/get-gerber-coordinate-with-padding"

describe("getGerberCoordinateWithPadding", () => {
  test("normalizes negative values that round to zero and rejects non-finite coordinates", () => {
    expect(getGerberCoordinateWithPadding(-0.0000001)).toBe("000000000")
    expect(getGerberCoordinateWithPadding(-0)).toBe("000000000")
    expect(() => getGerberCoordinateWithPadding(Number.NaN)).toThrow(RangeError)
    expect(() =>
      getGerberCoordinateWithPadding(Number.POSITIVE_INFINITY),
    ).toThrow(RangeError)
  })
})

describe("gerber comment command", () => {
  test("sanitizes reserved Gerber delimiters and newlines in G04 comments", () => {
    const out = comment.stringify({
      command_code: "G04",
      comment: "Board * rev%2\nline2",
    })
    expect(out).toBe("G04 Board  rev2 line2*")
    expect(out.slice(0, -1)).not.toContain("*")
    expect(out).not.toContain("%")
    expect(out).not.toContain("\n")
  })
})

describe("gerber format_specification command", () => {
  test("honors configured format fields instead of always hardcoding %FSLAX46Y46*%", () => {
    expect(
      format_specification.stringify(format_specification.schema.parse({})),
    ).toBe("%FSLAX46Y46*%")

    expect(
      format_specification.stringify(
        format_specification.schema.parse({
          zero_omission_mode: "T",
          coordinate_notation: "I",
          x_integer_digits: 3,
          x_decimal_digits: 5,
          y_integer_digits: 3,
          y_decimal_digits: 5,
        }),
      ),
    ).toBe("%FSTIX35Y35*%")
  })
})

describe("getAllTraceWidths", () => {
  test("ignores non-positive and non-finite trace widths", () => {
    const widths = getAllTraceWidths([
      {
        type: "pcb_trace",
        pcb_trace_id: "t1",
        route: [
          { route_type: "wire", x: 0, y: 0, width: 0.25, layer: "top" },
          { route_type: "wire", x: 1, y: 0, width: 0, layer: "top" },
          { route_type: "wire", x: 2, y: 0, width: -0.2, layer: "top" },
          { route_type: "wire", x: 3, y: 0, width: Number.NaN, layer: "top" },
        ],
      },
    ])

    expect(widths.top).toEqual([0.25])
  })
})

describe("excellon drill_at and define_tool commands", () => {
  test("drill_at normalizes negative zero and rejects non-finite coordinates", () => {
    expect(
      drill_at.stringify({
        command_code: "drill_at",
        x: -0.00001,
        y: -0,
      }),
    ).toBe("X0.0000Y0.0000")

    expect(() =>
      drill_at.stringify({
        command_code: "drill_at",
        x: Number.NaN,
        y: 1,
      }),
    ).toThrow(RangeError)
  })

  test("define_tool rejects non-positive or non-finite tool_number and diameter", () => {
    expect(
      define_tool.stringify({
        command_code: "define_tool",
        tool_number: 1,
        diameter: 0.3,
      }),
    ).toBe("T1C0.300000")

    expect(() =>
      define_tool.stringify({
        command_code: "define_tool",
        tool_number: 1,
        diameter: 0,
      }),
    ).toThrow(RangeError)

    expect(() =>
      define_tool.stringify({
        command_code: "define_tool",
        tool_number: 0,
        diameter: 0.3,
      }),
    ).toThrow(RangeError)
  })
})
