import { z } from "zod"
import { defineExcellonDrillCommand } from "../define-excellon-drill-command"

export const aper_function_header = defineExcellonDrillCommand({
  command_code: "aper_function_header",
  schema: z.object({
    command_code: z
      .literal("aper_function_header")
      .default("aper_function_header"),
    is_plated: z.boolean(),
    drill_function: z
      .enum(["ViaDrill", "ComponentDrill"])
      .default("ComponentDrill"),
  }),
  stringify({ drill_function = "ComponentDrill" }) {
    // XNC section 4: plating and span belong to TF.FileFunction, not the tool.
    return `; #@! TA.AperFunction,${drill_function}`
  },
})
