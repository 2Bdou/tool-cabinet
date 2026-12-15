import { describe, expect, it } from "vitest"
import { TOOLS_LIST_URI, registerCapabilities, toolSchemaUri } from "../../src/mcp/capabilities"
import { createToolRegistry } from "../../src/mcp/tools"
import { createContext } from "./tools/test-context"

function registry() {
  const value = createToolRegistry()
  registerCapabilities(value)
  return value
}

describe("MCP resources", () => {
  it("publishes complete tool metadata as canonical JSON", async () => {
    const tools = registry()
    const result = await tools.readResource(TOOLS_LIST_URI, createContext())
    expect(result.contents[0]).toMatchObject({ uri: TOOLS_LIST_URI, mimeType: "application/json" })
    const content = result.contents[0]
    if (!content || !("text" in content)) throw new Error("Expected text resource")
    const parsed = JSON.parse(content.text) as { tools: unknown[] }
    expect(parsed.tools).toHaveLength(17)
    expect(parsed.tools).toEqual(tools.list())
  })

  it("publishes an input/output schema resource for every operation", async () => {
    const tools = registry()
    const resources = tools.listResources()
    expect(resources).toHaveLength(18)
    expect(toolSchemaUri("tool_uuid_generate")).toBe("tool-cabinet://tools/uuid_generate/schema")
    const uri = toolSchemaUri("tool_hash_compute")
    const result = await tools.readResource(uri, createContext())
    const content = result.contents[0]
    if (!content || !("text" in content)) throw new Error("Expected schema text")
    const schema = JSON.parse(content.text) as {
      name: string
      inputSchema: { required?: string[] }
    }
    expect(schema.name).toBe("tool_hash_compute")
    expect(schema.inputSchema.required).toEqual(["input", "algorithm"])
  })
})

describe("MCP prompts", () => {
  it("lists all three prompts and returns password best practices with defaults", async () => {
    const tools = registry()
    expect(tools.listPrompts().map((prompt) => prompt.name)).toEqual([
      "tool-cabinet:generate-password",
      "tool-cabinet:verify-hash",
      "tool-cabinet:debug-jwt",
    ])
    const result = await tools.getPromptResult(
      "tool-cabinet:generate-password",
      {},
      createContext(),
    )
    expect(result.messages[0]?.content).toMatchObject({ type: "text" })
    if (result.messages[0]?.content.type !== "text") throw new Error("Expected text")
    expect(result.messages[0].content.text).toContain("length 24")
    expect(result.messages[0].content.text).toContain("password manager")
  })

  it("injects explicit password options and required hash verification inputs", async () => {
    const tools = registry()
    const password = await tools.getPromptResult(
      "tool-cabinet:generate-password",
      { length: "32", purpose: "CI" },
      createContext(),
    )
    if (password.messages[0]?.content.type !== "text") throw new Error("Expected text")
    expect(password.messages[0].content.text).toContain("length 32")
    expect(password.messages[0].content.text).toContain("for CI")

    const hash = await tools.getPromptResult(
      "tool-cabinet:verify-hash",
      {
        content: "release",
        expected: "ABC",
        algorithm: "sha512",
      },
      createContext(),
    )
    if (hash.messages[0]?.content.type !== "text") throw new Error("Expected text")
    expect(hash.messages[0].content.text).toContain("sha512")
    expect(hash.messages[0].content.text).toContain("ABC")
    expect(hash.messages[0].content.text).toContain("does not prove publisher identity")
    await expect(
      tools.getPromptResult("tool-cabinet:verify-hash", {}, createContext()),
    ).rejects.toMatchObject({ code: -32602 })
  })

  it("returns JWT expiry and signature-verification guidance", async () => {
    const tools = registry()
    const result = await tools.getPromptResult(
      "tool-cabinet:debug-jwt",
      { token: "a.b.c" },
      createContext(),
    )
    if (result.messages[0]?.content.type !== "text") throw new Error("Expected text")
    expect(result.messages[0].content.text).toContain("does not verify signatures")
    expect(result.messages[0].content.text).toContain("a.b.c")
  })
})
