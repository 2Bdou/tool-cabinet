import { fromBase64, toBase64 } from "../../lib/base64"
import type { ToolRegistry } from "../registry"
import { base64DecodeInputSchema, base64EncodeInputSchema, base64OutputSchema } from "../schemas"
import { invalidInput, pureAnnotations } from "./helpers"

export function registerBase64Tools(registry: ToolRegistry): void {
  registry.register({
    name: "tool_base64_encode",
    title: "Encode Base64",
    description: "Encode text as standard or URL-safe Base64.",
    inputSchema: base64EncodeInputSchema,
    outputSchema: base64OutputSchema,
    annotations: pureAnnotations,
    handler: (input) => ({
      output: toBase64(input.input, input.urlSafe),
    }),
  })

  registry.register({
    name: "tool_base64_decode",
    title: "Decode Base64",
    description: "Decode standard or URL-safe Base64 as text.",
    inputSchema: base64DecodeInputSchema,
    outputSchema: base64OutputSchema,
    annotations: pureAnnotations,
    handler: (input) => {
      try {
        return { output: fromBase64(input.input) }
      } catch (error) {
        invalidInput(error, "Invalid Base64 input")
      }
    },
  })
}
