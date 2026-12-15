import { describe, expect, it } from "vitest"
import { McpError } from "../../../src/mcp/errors"
import { invalidInput, pureAnnotations, randomAnnotations } from "../../../src/mcp/tools/helpers"

describe("tool adapter helpers", () => {
  it("declares pure and random tools with accurate idempotency", () => {
    expect(pureAnnotations).toEqual({
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    })
    expect(randomAnnotations).toMatchObject({ idempotentHint: false, readOnlyHint: true })
  })

  it("maps unknown failures and preserves existing MCP errors", () => {
    expect(() => invalidInput(new Error("private"), "Bad input")).toThrow("Bad input")
    try {
      invalidInput(new Error("private"), "Bad input")
    } catch (error) {
      expect(error).toMatchObject({ code: -32602, message: "Bad input" })
      expect(JSON.stringify(error)).not.toContain("private")
    }
    const original = McpError.internal("known")
    expect(() => invalidInput(original, "unused")).toThrow(original)
  })
})
