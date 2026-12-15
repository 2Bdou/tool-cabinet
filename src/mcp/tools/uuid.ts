import { formatUuid, makeUuid } from "../../lib/uuid"
import type { ToolRegistry } from "../registry"
import { uuidGenerateInputSchema, uuidGenerateOutputSchema } from "../schemas"
import { randomAnnotations } from "./helpers"

export function registerUuidTools(registry: ToolRegistry): void {
  registry.register({
    name: "tool_uuid_generate",
    title: "Generate UUIDs",
    description: "Generate one or more random UUID v4 values.",
    inputSchema: uuidGenerateInputSchema,
    outputSchema: uuidGenerateOutputSchema,
    annotations: randomAnnotations,
    handler: (input) => ({
      uuids: Array.from({ length: input.count }, () =>
        formatUuid(makeUuid(), input.uppercase, !input.noHyphens),
      ),
    }),
  })
}
