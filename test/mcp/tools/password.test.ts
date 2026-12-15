import { describe, expect, it } from "vitest"
import { SETS } from "../../../src/lib/password"
import { createToolRegistry } from "../../../src/mcp/tools"
import { createContext } from "./test-context"

const registry = createToolRegistry()
const context = createContext()

describe("tool_password_generate", () => {
  it("generates the default sixteen-character password from the full charset", async () => {
    const result = await registry.call("tool_password_generate", {}, context)
    const password = result.password as string
    expect(password).toHaveLength(16)
    const allowed = new Set(`${SETS.lower}${SETS.upper}${SETS.number}${SETS.symbol}`)
    expect([...password].every((character) => allowed.has(character))).toBe(true)
  })

  it("honours length, alphanumeric-only, and similar-character exclusion", async () => {
    const short = await registry.call(
      "tool_password_generate",
      {
        length: 4,
        charset: "alphanum",
        excludeSimilar: true,
      },
      context,
    )
    expect(short.password).toHaveLength(4)
    expect(short.password).toMatch(/^[A-Za-z0-9]+$/)
    expect(short.password).not.toMatch(/[O0oIl1]/)
    const symbols = await registry.call(
      "tool_password_generate",
      {
        length: 64,
        charset: "symbols",
        excludeSimilar: true,
      },
      context,
    )
    expect(symbols.password).toHaveLength(64)
    expect(symbols.password).not.toMatch(/[A-Za-z0-9|`'"]/)
  })

  it("rejects lengths outside the safe bounds and unknown charsets", async () => {
    await expect(
      registry.call("tool_password_generate", { length: 3 }, context),
    ).rejects.toMatchObject({ code: -32602 })
    await expect(
      registry.call("tool_password_generate", { length: 65 }, context),
    ).rejects.toMatchObject({ code: -32602 })
    await expect(
      registry.call("tool_password_generate", { charset: "emoji" }, context),
    ).rejects.toMatchObject({ code: -32602 })
  })
})
