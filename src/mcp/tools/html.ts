import { decodeHtml, encodeHtml } from "../../lib/html"
import type { ToolRegistry } from "../registry"
import { htmlInputSchema, htmlOutputSchema } from "../schemas"
import { pureAnnotations } from "./helpers"

export function registerHtmlTools(registry: ToolRegistry): void {
  registry.register({
    name: "tool_html_encode",
    title: "Encode HTML Entities",
    description: "Encode special characters as HTML entities.",
    inputSchema: htmlInputSchema,
    outputSchema: htmlOutputSchema,
    annotations: pureAnnotations,
    handler: (input) => ({ output: encodeHtml(input.input) }),
  })

  registry.register({
    name: "tool_html_decode",
    title: "Decode HTML Entities",
    description: "Decode supported HTML entities to their original characters.",
    inputSchema: htmlInputSchema,
    outputSchema: htmlOutputSchema,
    annotations: pureAnnotations,
    handler: (input) => ({ output: decodeHtml(input.input) }),
  })
}
