import { buildPasswordCharset, randomChars } from "../../lib/password"
import type { ToolRegistry } from "../registry"
import { passwordGenerateInputSchema, passwordGenerateOutputSchema } from "../schemas"
import { randomAnnotations } from "./helpers"

export function registerPasswordTools(registry: ToolRegistry): void {
  registry.register({
    name: "tool_password_generate",
    title: "Generate Password",
    description: "Generate a random password using the selected character set.",
    inputSchema: passwordGenerateInputSchema,
    outputSchema: passwordGenerateOutputSchema,
    annotations: randomAnnotations,
    handler: (input) => ({
      password: randomChars(
        buildPasswordCharset(input.charset, input.excludeSimilar),
        input.length,
      ),
    }),
  })
}
