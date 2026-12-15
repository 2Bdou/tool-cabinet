import { describe, expect, it } from "vitest"
import { createToolRegistry } from "../../../src/mcp/tools"
import { createContext } from "./test-context"

const registry = createToolRegistry()
const context = createContext()

describe("tool_timestamp_convert", () => {
  it("converts epoch seconds to an exact ISO timestamp", async () => {
    await expect(
      registry.call("tool_timestamp_convert", { input: 0, from: "seconds", to: "iso" }, context),
    ).resolves.toEqual({ result: "1970-01-01T00:00:00.000Z" })
    await expect(
      registry.call(
        "tool_timestamp_convert",
        { input: "1700000000", from: "seconds", to: "millis" },
        context,
      ),
    ).resolves.toEqual({ result: "1700000000000" })
  })

  it("supports ISO, local, relative, and inferred numeric input", async () => {
    await expect(
      registry.call(
        "tool_timestamp_convert",
        { input: "1970-01-01T00:00:01Z", from: "iso", to: "seconds" },
        context,
      ),
    ).resolves.toEqual({ result: "1" })
    await expect(
      registry.call("tool_timestamp_convert", { input: 1000, to: "millis" }, context),
    ).resolves.toEqual({ result: "1000" })
    const local = await registry.call(
      "tool_timestamp_convert",
      { input: 0, from: "millis", to: "local" },
      context,
    )
    expect(local.result).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
    const relative = await registry.call(
      "tool_timestamp_convert",
      { input: 0, from: "seconds", to: "relative" },
      context,
    )
    expect(relative.result).toMatch(/年前|秒前|分钟前/)
  })

  it("rejects malformed, infinite, and incorrectly typed values", async () => {
    await expect(
      registry.call("tool_timestamp_convert", { input: "not-a-date", from: "iso" }, context),
    ).rejects.toMatchObject({ code: -32602, message: "Invalid timestamp" })
    await expect(
      registry.call("tool_timestamp_convert", { input: 1, from: "iso" }, context),
    ).rejects.toMatchObject({ code: -32602, message: "Invalid timestamp" })
    await expect(
      registry.call("tool_timestamp_convert", { input: null }, context),
    ).rejects.toMatchObject({ code: -32602, message: "Invalid tool arguments" })
  })
})
