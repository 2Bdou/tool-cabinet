import { describe, expect, it } from "vitest"
import { createToolRegistry } from "../../../src/mcp/tools"
import { createContext } from "./test-context"

const registry = createToolRegistry()
const context = createContext()

describe("tool_case_convert", () => {
  it("supports all seven case conversions with exact output", async () => {
    const expected = {
      upper: "HELLO WORLD",
      lower: "hello world",
      title: "Hello World",
      camel: "helloWorld",
      snake: "hello_world",
      kebab: "hello-world",
      pascal: "HelloWorld",
    } as const
    for (const [to, output] of Object.entries(expected)) {
      await expect(
        registry.call("tool_case_convert", { input: "hello world", to }, context),
      ).resolves.toEqual({ output })
    }
  })

  it("normalizes separators and camel humps and preserves empty input", async () => {
    await expect(
      registry.call("tool_case_convert", { input: "helloWorld-test_case", to: "snake" }, context),
    ).resolves.toEqual({ output: "hello_world_test_case" })
    await expect(
      registry.call("tool_case_convert", { input: "", to: "pascal" }, context),
    ).resolves.toEqual({ output: "" })
  })

  it("rejects an unsupported target and missing input", async () => {
    await expect(
      registry.call("tool_case_convert", { input: "x", to: "constant" }, context),
    ).rejects.toMatchObject({ code: -32602 })
    await expect(
      registry.call("tool_case_convert", { to: "upper" }, context),
    ).rejects.toMatchObject({ code: -32602 })
  })
})
