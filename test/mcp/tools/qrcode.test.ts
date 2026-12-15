import { describe, expect, it } from "vitest"
import { createToolRegistry } from "../../../src/mcp/tools"
import { createContext } from "./test-context"

const registry = createToolRegistry()
const context = createContext()

describe("tool_qrcode_generate", () => {
  it("returns both a real PNG signature and an SVG document", async () => {
    const result = await registry.call(
      "tool_qrcode_generate",
      { text: "https://example.com" },
      context,
    )
    expect(result.pngBase64).toMatch(/^iVBORw0KGgo/)
    expect(result.svg).toContain("<svg")
    expect(result.svg).toContain("xmlns")
  })

  it("accepts minimum dimensions and zero margin", async () => {
    const result = await registry.call(
      "tool_qrcode_generate",
      { text: "A", size: 64, margin: 0 },
      context,
    )
    expect(result.pngBase64).toMatch(/^iVBORw0KGgo/)
    expect(result.svg).toContain("<svg")
  })

  it("rejects schema violations and content that cannot be encoded", async () => {
    await expect(
      registry.call("tool_qrcode_generate", { text: "", size: 63 }, context),
    ).rejects.toMatchObject({ code: -32602, message: "Invalid tool arguments" })
    await expect(
      registry.call("tool_qrcode_generate", { text: "x".repeat(4096) }, context),
    ).rejects.toMatchObject({ code: -32602, message: "Unable to generate QR code" })
  })
})
