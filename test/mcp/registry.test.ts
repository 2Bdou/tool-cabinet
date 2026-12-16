import { describe, expect, it, vi } from "vitest"
import { z } from "zod"
import { ToolRegistry } from "../../src/mcp/registry"
import { createContext } from "./tools/test-context"

const inputSchema = z.object({ value: z.string() }).strict()
const outputSchema = z.object({ length: z.number() }).strict()
const context = createContext()

function registryWithTool(): ToolRegistry {
  const registry = new ToolRegistry()
  registry.register({
    name: "test_echo",
    title: "Echo",
    description: "Return input length",
    inputSchema,
    outputSchema,
    annotations: { readOnlyHint: true },
    handler: (input) => ({ length: input.value.length }),
  })
  return registry
}

describe("ToolRegistry tools", () => {
  it("lists cloned metadata, exposes generated schemas, and invokes validated input", async () => {
    const registry = registryWithTool()
    const listed = registry.list()
    expect(listed).toHaveLength(1)
    expect(listed[0]).toMatchObject({
      name: "test_echo",
      title: "Echo",
      annotations: { readOnlyHint: true },
    })
    expect(listed[0]?.inputSchema).toMatchObject({ type: "object", required: ["value"] })
    expect(listed[0]?.outputSchema).toMatchObject({ type: "object", required: ["length"] })
    expect(registry.get("test_echo")).toEqual(listed[0])
    expect(registry.get("missing")).toBeUndefined()
    await expect(registry.call("test_echo", { value: "abcd" }, context)).resolves.toEqual({
      length: 4,
    })
    const clone = registry.list()
    clone[0]!.title = "changed"
    expect(registry.get("test_echo")?.title).toBe("Echo")
  })

  it("supports registerTool aliases and rejects duplicate or unknown tools", async () => {
    const registry = new ToolRegistry()
    registry.registerTool({
      name: "test",
      inputSchema,
      outputSchema,
      handler: (input) => ({ length: input.value.length }),
    })
    await expect(registry.call("test", { value: "x" }, context)).resolves.toEqual({ length: 1 })
    expect(() =>
      registry.registerTool({
        name: "test",
        inputSchema,
        outputSchema,
        handler: () => ({ length: 0 }),
      }),
    ).toThrow("Tool already registered")
    await expect(registry.call("missing", {}, context)).rejects.toMatchObject({
      code: -32602,
      message: "Unknown tool: missing",
    })
  })

  it("maps invalid input and invalid output to distinct protocol errors", async () => {
    const registry = registryWithTool()
    await expect(registry.call("test_echo", { value: 1 }, context)).rejects.toMatchObject({
      code: -32602,
      message: "Invalid tool arguments",
    })
    registry.register({
      name: "bad_output",
      inputSchema,
      outputSchema,
      handler: () => ({ length: "wrong" }) as unknown as { length: number },
    })
    await expect(registry.call("bad_output", { value: "x" }, context)).rejects.toMatchObject({
      code: -32603,
      message: "Tool output validation failed",
    })
  })
})

describe("ToolRegistry resources", () => {
  it("registers, lists, gets, and reads resource metadata and contents", async () => {
    const registry = new ToolRegistry()
    const handler = vi.fn(() => ({ contents: [{ uri: "test://one", text: "body" }] }))
    registry.registerResource({
      uri: "test://one",
      name: "One",
      title: "First",
      description: "resource",
      mimeType: "text/plain",
      size: 4,
      handler,
    })
    expect(registry.listResources()).toEqual([
      {
        uri: "test://one",
        name: "One",
        title: "First",
        description: "resource",
        mimeType: "text/plain",
        size: 4,
      },
    ])
    expect(registry.getResource("test://one")?.name).toBe("One")
    expect(registry.getResource("missing")).toBeUndefined()
    await expect(registry.readResource("test://one", context)).resolves.toEqual({
      contents: [{ uri: "test://one", text: "body" }],
    })
    expect(handler).toHaveBeenCalledWith(context)
    expect(() =>
      registry.registerResource({ uri: "test://one", name: "duplicate", handler }),
    ).toThrow("Resource already registered")
    await expect(registry.readResource("missing", context)).rejects.toMatchObject({ code: -32602 })
  })

  it("omits optional resource metadata when fields are absent", () => {
    const registry = new ToolRegistry()
    registry.registerResource({
      uri: "test://minimal",
      name: "Minimal",
      handler: () => ({ contents: [] }),
    })
    expect(registry.listResources()).toEqual([{ uri: "test://minimal", name: "Minimal" }])
  })
})

describe("ToolRegistry prompts", () => {
  it("lists cloned arguments and invokes a prompt with validated required arguments", async () => {
    const registry = new ToolRegistry()
    const handler = vi.fn((args: Record<string, string>) => ({
      messages: [
        { role: "user" as const, content: { type: "text" as const, text: args.value ?? "" } },
      ],
    }))
    registry.registerPrompt({
      name: "test:prompt",
      title: "Prompt",
      description: "test",
      arguments: [{ name: "value", description: "required", required: true }],
      handler,
    })
    expect(registry.getPrompt("test:prompt")?.title).toBe("Prompt")
    expect(registry.getPrompt("missing")).toBeUndefined()
    const listed = registry.listPrompts()
    expect(listed[0]?.arguments?.[0]).toEqual({
      name: "value",
      description: "required",
      required: true,
    })
    listed[0]!.arguments![0]!.description = "changed"
    expect(registry.listPrompts()[0]?.arguments?.[0]?.description).toBe("required")
    await expect(
      registry.getPromptResult("test:prompt", { value: "hello" }, context),
    ).resolves.toEqual({ messages: [{ role: "user", content: { type: "text", text: "hello" } }] })
    expect(handler).toHaveBeenCalledWith({ value: "hello" }, context)
    await expect(registry.getPromptResult("test:prompt", {}, context)).rejects.toMatchObject({
      code: -32602,
      message: "Missing prompt argument: value",
    })
    await expect(registry.getPromptResult("missing", {}, context)).rejects.toMatchObject({
      code: -32602,
    })
    expect(() => registry.registerPrompt({ name: "test:prompt", handler })).toThrow(
      "Prompt already registered",
    )
  })
})
