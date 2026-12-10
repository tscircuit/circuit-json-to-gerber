import { z } from "zod"
import { defineExcellonDrillCommand } from "../define-excellon-drill-command"

export const G85 = defineExcellonDrillCommand({
  command_code: "G85",
  schema: z.object({
    command_code: z.literal("G85").default("G85"),
    // Slot start point. When set, the slot is written as one block
    // (X..Y..G85X..Y..), the form routed slots use in Excellon files.
    start_x: z.number().optional(),
    start_y: z.number().optional(),
    x: z.number(),
    y: z.number(),
    width: z.number(), // slot width = tool diameter
  }),
  stringify: ({ start_x, start_y, x, y }) => {
    const end = `G85X${x.toFixed(3)}Y${y.toFixed(3)}`
    if (start_x === undefined || start_y === undefined) return end
    return `X${start_x.toFixed(4)}Y${start_y.toFixed(4)}${end}`
  },
})
