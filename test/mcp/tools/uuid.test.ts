import { describe, expect, it } from "vitest"
import { createToolRegistry } from "../../../src/mcp/tools"
import { createContext } from "./test-context"

const registry = createToolRegistry()
const context = createContext()

describe("tool_uuid_generate", () => {
  it("generates the requested number of canonical UUID v4 values", async () => {
    const result = await registry.call("tool_uuid_generate", { count: 2 }, context)
    expect(result.uuids).toHaveLength(2)
    for (const uuid of result.uuids as string[]) {
      expect(uuid).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    }
    expect(new Set(result.uuids as string[]).size).toBe(2)
  })

  it("applies uppercase and hyphen removal at the lower count boundary", async () => {
    const result = await registry.call(
      "tool_uuid_generate",
      {
        count: 1,
        uppercase: true,
        noHyphens: true,
      },
      context,
    )
    const uuids = result.uuids as string[]
    expect(uuids).toHaveLength(1)
    expect(uuids[0]).toMatch(/^[0-9A-F]{32}$/)
    expect(uuids[0]?.[12]).toBe("4")
  })

  it("rejects zero, excess count, and unknown arguments", async () => {
    await expect(registry.call("tool_uuid_generate", { count: 0 }, context)).rejects.toMatchObject({
      code: -32602,
      message: "Invalid tool arguments",
    })
    await expect(
      registry.call("tool_uuid_generate", { count: 101 }, context),
    ).rejects.toMatchObject({ code: -32602 })
    await expect(
      registry.call("tool_uuid_generate", { extra: true }, context),
    ).rejects.toMatchObject({ code: -32602 })
  })
})
