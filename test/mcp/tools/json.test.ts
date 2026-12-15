import { describe, expect, it } from "vitest"
import { createToolRegistry } from "../../../src/mcp/tools"
import { createContext } from "./test-context"

const registry = createToolRegistry()
const context = createContext()

describe("tool_json_format", () => {
  it("prettifies and minifies JSON with exact output", async () => {
    await expect(
      registry.call("tool_json_format", { input: '{"a":1}', action: "prettify" }, context),
    ).resolves.toEqual({ output: '{\n  "a": 1\n}', valid: true })
    await expect(
      registry.call("tool_json_format", { input: '{ "a": [1, 2] }', action: "minify" }, context),
    ).resolves.toEqual({ output: '{"a":[1,2]}', valid: true })
  })

  it("preserves valid input for validate and handles empty input", async () => {
    await expect(
      registry.call("tool_json_format", { input: ' { "ok": true } ', action: "validate" }, context),
    ).resolves.toEqual({ output: ' { "ok": true } ', valid: true })
    await expect(
      registry.call("tool_json_format", { input: "", action: "prettify" }, context),
    ).resolves.toEqual({ output: "", valid: true })
  })

  it("returns validation errors as data and rejects invalid actions", async () => {
    const invalid = await registry.call(
      "tool_json_format",
      { input: "{", action: "validate" },
      context,
    )
    expect(invalid.output).toBe("")
    expect(invalid.valid).toBe(false)
    expect(invalid.error).toEqual(expect.stringMatching(/JSON|position|property|end/i))
    await expect(
      registry.call("tool_json_format", { input: "{}", action: "unknown" }, context),
    ).rejects.toMatchObject({ code: -32602 })
  })
})
