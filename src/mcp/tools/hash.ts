import { hashText } from "../../lib/hash"
import type { ToolRegistry } from "../registry"
import { hashComputeInputSchema, hashComputeOutputSchema } from "../schemas"
import { pureAnnotations } from "./helpers"

export function registerHashTools(registry: ToolRegistry): void {
  registry.register({
    name: "tool_hash_compute",
    title: "Compute Hash",
    description: "Compute a cryptographic hash of text.",
    inputSchema: hashComputeInputSchema,
    outputSchema: hashComputeOutputSchema,
    annotations: pureAnnotations,
    handler: async (input) => ({
      hash: await hashText(input.input, input.algorithm),
    }),
  })
}
