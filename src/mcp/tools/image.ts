import { parseImageDataUrl } from "../../lib/data-url"
import type { ToolRegistry } from "../registry"
import { imageBase64InputSchema, imageBase64OutputSchema } from "../schemas"
import { invalidInput, pureAnnotations } from "./helpers"

export function registerImageTools(registry: ToolRegistry): void {
  registry.register({
    name: "tool_image_base64",
    title: "Parse Image Base64",
    description: "Extract Base64 data, MIME type, and size from an image data URL.",
    inputSchema: imageBase64InputSchema,
    outputSchema: imageBase64OutputSchema,
    annotations: pureAnnotations,
    handler: (input) => {
      try {
        return parseImageDataUrl(input.dataUrl)
      } catch (error) {
        invalidInput(error, "Invalid or oversized image data URL")
      }
    },
  })
}
