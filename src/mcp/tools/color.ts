import { convertColor } from "../../lib/color"
import type { ToolRegistry } from "../registry"
import { colorConvertInputSchema, colorConvertOutputSchema } from "../schemas"
import { invalidInput, pureAnnotations } from "./helpers"

export function registerColorTools(registry: ToolRegistry): void {
  registry.register({
    name: "tool_color_convert",
    title: "Convert Color",
    description: "Convert a color between HEX, RGB, and HSL formats.",
    inputSchema: colorConvertInputSchema,
    outputSchema: colorConvertOutputSchema,
    annotations: pureAnnotations,
    handler: (input) => {
      try {
        return { output: convertColor(input.input, input.from, input.to) }
      } catch (error) {
        invalidInput(error, "Invalid color")
      }
    },
  })
}
