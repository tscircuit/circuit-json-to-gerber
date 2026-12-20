import { z } from "zod"
import { defineExcellonDrillCommand } from "../define-excellon-drill-command"

const formatDrillCoordinate = (value: number): string => {
  if (!Number.isFinite(value)) {
    throw new RangeError(
      `Excellon drill coordinate must be finite, got ${value}`,
    )
  }
  const formatted = value.toFixed(4)
  return formatted === "-0.0000" ? "0.0000" : formatted
}

export const drill_at = defineExcellonDrillCommand({
  command_code: "drill_at",
  schema: z.object({
    command_code: z.literal("drill_at").default("drill_at"),
    x: z.number(),
    y: z.number(),
  }),
  stringify: (c) =>
    `X${formatDrillCoordinate(c.x)}Y${formatDrillCoordinate(c.y)}`,
})
