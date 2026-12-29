import { z } from "zod"
import { defineExcellonDrillCommand } from "../define-excellon-drill-command"

export const G85 = defineExcellonDrillCommand({
  command_code: "G85",
  schema: z.object({
    command_code: z.literal("G85").default("G85"),
    start: z.object({ x: z.number(), y: z.number() }).optional(),
    x: z.number(),
    y: z.number(),
    width: z.number(), // slot width = tool diameter
  }),
  stringify: ({ start, x, y }) =>
    start
      ? `X${start.x.toFixed(4)}Y${start.y.toFixed(4)}G85X${x.toFixed(4)}Y${y.toFixed(4)}`
      : `G85X${x.toFixed(3)}Y${y.toFixed(3)}`,
})
