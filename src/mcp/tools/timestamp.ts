import { convertTimestamp } from "../../lib/timestamp"
import type { ToolRegistry } from "../registry"
import { timestampConvertInputSchema, timestampConvertOutputSchema } from "../schemas"
import { invalidInput, pureAnnotations } from "./helpers"

export function registerTimestampTools(registry: ToolRegistry): void {
  registry.register({
    name: "tool_timestamp_convert",
    title: "Convert Timestamp",
    description: "Convert Unix timestamps and dates between supported formats.",
    inputSchema: timestampConvertInputSchema,
    outputSchema: timestampConvertOutputSchema,
    annotations: pureAnnotations,
    handler: (input) => {
      try {
        return {
          result: convertTimestamp(input.input, input.from, input.to),
        }
      } catch (error) {
        invalidInput(error, "Invalid timestamp")
      }
    },
  })
}
