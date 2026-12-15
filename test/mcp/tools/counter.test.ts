import { describe, expect, it } from "vitest"
import { createToolRegistry } from "../../../src/mcp/tools"
import { createContext } from "./test-context"

const registry = createToolRegistry()
const context = createContext()

describe("tool_counter_count", () => {
  it("counts Unicode code points, mixed-language words, lines, and UTF-8 bytes", async () => {
    const result = await registry.call("tool_counter_count", { text: "Hello 世界\ntest" }, context)
    expect(result).toEqual({ chars: 13, words: 4, lines: 2, bytes: 17, readTimeSec: 60 })
  })

  it("returns all zero values for the empty-text boundary", async () => {
    await expect(registry.call("tool_counter_count", { text: "" }, context)).resolves.toEqual({
      chars: 0,
      words: 0,
      lines: 0,
      bytes: 0,
      readTimeSec: 0,
    })
    await expect(registry.call("tool_counter_count", { text: "hello" }, context)).resolves.toEqual({
      chars: 5,
      words: 1,
      lines: 1,
      bytes: 5,
      readTimeSec: 60,
    })
  })

  it("rejects omitted text, non-string text, and unknown properties", async () => {
    await expect(registry.call("tool_counter_count", {}, context)).rejects.toMatchObject({
      code: -32602,
    })
    await expect(registry.call("tool_counter_count", { text: 123 }, context)).rejects.toMatchObject(
      { code: -32602 },
    )
    await expect(
      registry.call("tool_counter_count", { text: "ok", extra: 1 }, context),
    ).rejects.toMatchObject({ code: -32602 })
  })
})
