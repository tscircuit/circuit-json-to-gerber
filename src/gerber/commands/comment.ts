import { z } from "zod"
import { defineGerberCommand } from "../define-gerber-command"

export const comment = defineGerberCommand({
  command_code: "G04",
  schema: z
    .object({
      command_code: z.literal("G04").default("G04"),
      comment: z.string(),
    })
    .describe(
      "Comment: A human readable comment, does not affect the image. 4.1",
    ),
  stringify: (c) => {
    const sanitized = c.comment.replace(/\r?\n/g, " ").replace(/[*%]/g, "")
    return `G04 ${sanitized}*`
  },
})

export type Comment = z.infer<typeof comment.schema>
