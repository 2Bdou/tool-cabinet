import { decodeUrl, encodeUrl } from "../../lib/url"
import type { ToolRegistry } from "../registry"
import { urlInputSchema, urlOutputSchema } from "../schemas"
import { invalidInput, pureAnnotations } from "./helpers"

export function registerUrlTools(registry: ToolRegistry): void {
  registry.register({
    name: "tool_url_encode",
    title: "Encode URL",
    description: "Encode a URL or URL component.",
    inputSchema: urlInputSchema,
    outputSchema: urlOutputSchema,
    annotations: pureAnnotations,
    handler: (input) => {
      try {
        return { output: encodeUrl(input.input, input.component) }
      } catch (error) {
        invalidInput(error, "Invalid URL input")
      }
    },
  })

  registry.register({
    name: "tool_url_decode",
    title: "Decode URL",
    description: "Decode a URL or URL component.",
    inputSchema: urlInputSchema,
    outputSchema: urlOutputSchema,
    annotations: pureAnnotations,
    handler: (input) => {
      try {
        return { output: decodeUrl(input.input, input.component) }
      } catch (error) {
        invalidInput(error, "Invalid URL input")
      }
    },
  })
}
