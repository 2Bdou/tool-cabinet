import { convertCase } from "../../lib/case"
import type { ToolRegistry } from "../registry"
import { caseConvertInputSchema, caseConvertOutputSchema } from "../schemas"
import { pureAnnotations } from "./helpers"

export function registerCaseTools(registry: ToolRegistry): void {
  registry.register({
    name: "tool_case_convert",
    title: "Convert Case",
    description: "Convert text to a supported letter case or naming style.",
    inputSchema: caseConvertInputSchema,
    outputSchema: caseConvertOutputSchema,
    annotations: pureAnnotations,
    handler: (input) => ({
      output: convertCase(input.input, input.to),
    }),
  })
}
