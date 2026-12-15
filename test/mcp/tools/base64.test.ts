import { describe, expect, it } from "vitest"
import { createToolRegistry } from "../../../src/mcp/tools"
import { createContext } from "./test-context"

const registry = createToolRegistry()
const context = createContext()

describe("Base64 tools", () => {
  it("encodes UTF-8 and decodes it without loss", async () => {
    const encoded = await registry.call("tool_base64_encode", { input: "你好" }, context)
    expect(encoded).toEqual({ output: "5L2g5aW9" })
    const decoded = await registry.call("tool_base64_decode", { input: encoded.output }, context)
    expect(decoded).toEqual({ output: "你好" })
  })

  it("supports URL-safe output and the empty-string boundary", async () => {
    const encoded = await registry.call(
      "tool_base64_encode",
      { input: "hello?", urlSafe: true },
      context,
    )
    expect(encoded).toEqual({ output: "aGVsbG8_" })
    const decoded = await registry.call(
      "tool_base64_decode",
      { input: "aGVsbG8_", urlSafe: true },
      context,
    )
    expect(decoded).toEqual({ output: "hello?" })
    await expect(registry.call("tool_base64_encode", { input: "" }, context)).resolves.toEqual({
      output: "",
    })
    await expect(registry.call("tool_base64_decode", { input: "  " }, context)).resolves.toEqual({
      output: "",
    })
  })

  it("maps malformed input and schema errors to invalid params", async () => {
    await expect(
      registry.call("tool_base64_decode", { input: "%not-base64" }, context),
    ).rejects.toMatchObject({ code: -32602, message: "Invalid Base64 input" })
    await expect(registry.call("tool_base64_encode", { input: 42 }, context)).rejects.toMatchObject(
      { code: -32602, message: "Invalid tool arguments" },
    )
  })
})
