import { decodeJwt } from "../../lib/jwt"
import type { ToolRegistry } from "../registry"
import { jwtDecodeInputSchema, jwtDecodeOutputSchema } from "../schemas"
import { invalidInput, pureAnnotations } from "./helpers"

export function registerJwtTools(registry: ToolRegistry): void {
  registry.register({
    name: "tool_jwt_decode",
    title: "Decode JWT",
    description:
      "Decode a JWT header and payload. valid reflects expiration only and does not include signature verification.",
    inputSchema: jwtDecodeInputSchema,
    outputSchema: jwtDecodeOutputSchema,
    annotations: pureAnnotations,
    handler: (input) => {
      try {
        return decodeJwt(input.token)
      } catch (error) {
        invalidInput(error, "Invalid JWT")
      }
    },
  })
}
