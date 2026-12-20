import { z } from "zod"
import { defineExcellonDrillCommand } from "../define-excellon-drill-command"

export const define_tool = defineExcellonDrillCommand({
  command_code: "define_tool",
  schema: z.object({
    command_code: z.literal("define_tool").default("define_tool"),
    tool_number: z.number(),
    diameter: z.number(),
  }),
  stringify: (c) => {
    if (!Number.isInteger(c.tool_number) || c.tool_number < 1) {
      throw new RangeError(
        `Excellon tool_number must be a positive integer, got ${c.tool_number}`,
      )
    }
    if (!Number.isFinite(c.diameter) || c.diameter <= 0) {
      throw new RangeError(
        `Excellon tool diameter must be positive and finite, got ${c.diameter}`,
      )
    }
    return `T${c.tool_number}C${c.diameter.toFixed(6)}`
  },
})
