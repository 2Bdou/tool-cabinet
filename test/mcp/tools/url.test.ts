import { describe, expect, it } from "vitest"
import { createToolRegistry } from "../../../src/mcp/tools"
import { createContext } from "./test-context"

const registry = createToolRegistry()
const context = createContext()

describe("URL tools", () => {
  it("encodes and decodes components including UTF-8", async () => {
    await expect(registry.call("tool_url_encode", { input: "a b&" }, context)).resolves.toEqual({
      output: "a%20b%26",
    })
    await expect(
      registry.call("tool_url_decode", { input: "%E4%BD%A0" }, context),
    ).resolves.toEqual({ output: "你" })
  })

  it("preserves URL delimiters in whole-URL mode and converts plus signs", async () => {
    await expect(
      registry.call(
        "tool_url_encode",
        {
          input: "https://example.com/a b?q=x y",
          component: false,
        },
        context,
      ),
    ).resolves.toEqual({ output: "https://example.com/a%20b?q=x%20y" })
    await expect(registry.call("tool_url_decode", { input: "a+b" }, context)).resolves.toEqual({
      output: "a b",
    })
    await expect(registry.call("tool_url_encode", { input: "" }, context)).resolves.toEqual({
      output: "",
    })
  })

  it("rejects malformed escapes and non-string input", async () => {
    await expect(registry.call("tool_url_decode", { input: "%" }, context)).rejects.toMatchObject({
      code: -32602,
      message: "Invalid URL input",
    })
    await expect(registry.call("tool_url_encode", { input: null }, context)).rejects.toMatchObject({
      code: -32602,
      message: "Invalid tool arguments",
    })
  })
})
