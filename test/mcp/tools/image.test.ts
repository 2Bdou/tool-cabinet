import { describe, expect, it } from "vitest"
import { createToolRegistry } from "../../../src/mcp/tools"
import { createContext } from "./test-context"

const registry = createToolRegistry()
const context = createContext()

describe("tool_image_base64", () => {
  it("extracts canonical Base64, normalized MIME type, and decoded byte size", async () => {
    const result = await registry.call(
      "tool_image_base64",
      {
        dataUrl: "data:image/PNG;base64,iVBO\nRw0KGgo=",
      },
      context,
    )
    expect(result).toEqual({ base64: "iVBORw0KGgo=", mimeType: "image/png", size: 8 })
  })

  it("accepts an empty image payload as the zero-byte boundary", async () => {
    await expect(
      registry.call("tool_image_base64", { dataUrl: "data:image/gif;base64," }, context),
    ).resolves.toEqual({ base64: "", mimeType: "image/gif", size: 0 })
  })

  it("rejects non-image URLs, malformed padding, and invalid Base64", async () => {
    await expect(
      registry.call("tool_image_base64", { dataUrl: "data:text/plain;base64,SGk=" }, context),
    ).rejects.toMatchObject({ code: -32602, message: "Invalid or oversized image data URL" })
    await expect(
      registry.call("tool_image_base64", { dataUrl: "data:image/png;base64,ZH==" }, context),
    ).rejects.toMatchObject({ code: -32602 })
    await expect(
      registry.call("tool_image_base64", { dataUrl: "data:image/png;base64,not_base64" }, context),
    ).rejects.toMatchObject({ code: -32602 })
    await expect(
      registry.call("tool_image_base64", { dataUrl: "" }, context),
    ).rejects.toMatchObject({ code: -32602, message: "Invalid tool arguments" })
  })
})
