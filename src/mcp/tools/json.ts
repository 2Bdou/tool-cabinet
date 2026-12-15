import { formatJson } from "../../lib/json"
import type { ToolRegistry } from "../registry"
import { jsonFormatInputSchema, jsonFormatOutputSchema } from "../schemas"
import { pureAnnotations } from "./helpers"

export function registerJsonTools(registry: ToolRegistry): void {
  registry.register({
    name: "tool_json_format",
    title: "Format JSON",
    description: "Prettify, minify, or validate JSON text.",
    inputSchema: jsonFormatInputSchema,
    outputSchema: jsonFormatOutputSchema,
    annotations: pureAnnotations,
    handler: (input) => {
      const result = formatJson(input.input, input.action !== "minify")
      if (!result.ok) {
        return { output: "", valid: false, error: result.error }
      }
      if (input.action === "validate") {
        return { output: input.input, valid: true }
      }
      return { output: result.text, valid: true }
    },
  })
}
