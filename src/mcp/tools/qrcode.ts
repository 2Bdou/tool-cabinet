import { qrPngBase64, qrSvg } from "../../lib/qrcode"
import type { ToolRegistry } from "../registry"
import { qrcodeGenerateInputSchema, qrcodeGenerateOutputSchema } from "../schemas"
import { invalidInput, pureAnnotations } from "./helpers"

export function registerQrcodeTools(registry: ToolRegistry): void {
  registry.register({
    name: "tool_qrcode_generate",
    title: "Generate QR Code",
    description: "Generate SVG and PNG representations of a QR code.",
    inputSchema: qrcodeGenerateInputSchema,
    outputSchema: qrcodeGenerateOutputSchema,
    annotations: pureAnnotations,
    handler: (input) => {
      try {
        const svg = qrSvg(input.text, input.size, input.margin)
        const pngBase64 = qrPngBase64(input.text, input.size, input.margin)
        return { svg, pngBase64 }
      } catch (error) {
        invalidInput(error, "Unable to generate QR code")
      }
    },
  })
}
