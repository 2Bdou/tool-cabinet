import { countText } from "../../lib/counter"
import type { ToolRegistry } from "../registry"
import { counterCountInputSchema, counterCountOutputSchema } from "../schemas"
import { pureAnnotations } from "./helpers"

export function registerCounterTools(registry: ToolRegistry): void {
  registry.register({
    name: "tool_counter_count",
    title: "Count Text",
    description: "Count characters, words, lines, bytes, and reading time.",
    inputSchema: counterCountInputSchema,
    outputSchema: counterCountOutputSchema,
    annotations: pureAnnotations,
    handler: (input) => {
      const { chars, words, lines, bytes, readTimeSec } = countText(input.text)
      return { chars, words, lines, bytes, readTimeSec }
    },
  })
}
