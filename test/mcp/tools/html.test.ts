import { describe, expect, it } from "vitest"
import { createToolRegistry } from "../../../src/mcp/tools"
import { createContext } from "./test-context"

const registry = createToolRegistry()
const context = createContext()

describe("HTML entity tools", () => {
  it("encodes every supported special character", async () => {
    await expect(registry.call("tool_html_encode", { input: `<&>"'` }, context)).resolves.toEqual({
      output: "&lt;&amp;&gt;&quot;&#39;",
    })
  })

  it("decodes entities after encoding and leaves ordinary input unchanged", async () => {
    await expect(
      registry.call("tool_html_decode", { input: "&lt;&amp;&gt;&quot;&#39;&apos;" }, context),
    ).resolves.toEqual({ output: `<&>"''` })
    await expect(
      registry.call("tool_html_encode", { input: "plain 文本" }, context),
    ).resolves.toEqual({ output: "plain 文本" })
    await expect(registry.call("tool_html_decode", { input: "" }, context)).resolves.toEqual({
      output: "",
    })
  })

  it("decodes ampersands last and rejects omitted or non-string input", async () => {
    await expect(
      registry.call("tool_html_decode", { input: "&amp;lt;" }, context),
    ).resolves.toEqual({ output: "&lt;" })
    await expect(registry.call("tool_html_encode", {}, context)).rejects.toMatchObject({
      code: -32602,
    })
    await expect(registry.call("tool_html_decode", { input: 1 }, context)).rejects.toMatchObject({
      code: -32602,
    })
  })
})
