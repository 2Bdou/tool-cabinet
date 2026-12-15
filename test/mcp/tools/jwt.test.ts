import { describe, expect, it } from "vitest"
import { createToolRegistry } from "../../../src/mcp/tools"
import { createContext } from "./test-context"

const registry = createToolRegistry()
const context = createContext()

function token(
  payload: Record<string, unknown>,
  header: Record<string, unknown> = { alg: "HS256", typ: "JWT" },
): string {
  const encode = (value: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(value)).toString("base64url")
  return `${encode(header)}.${encode(payload)}.signature`
}

describe("tool_jwt_decode", () => {
  it("decodes header and payload and treats a future exp as valid", async () => {
    const exp = Math.floor(Date.now() / 1000) + 3600
    const result = await registry.call(
      "tool_jwt_decode",
      {
        token: token({ sub: "user-1", scope: "read", exp }),
      },
      context,
    )
    expect(result).toEqual({
      header: { alg: "HS256", typ: "JWT" },
      payload: { sub: "user-1", scope: "read", exp },
      exp,
      valid: true,
    })
  })

  it("marks an expired token invalid and permits a missing exp", async () => {
    const expired = await registry.call("tool_jwt_decode", { token: token({ exp: 0 }) }, context)
    expect(expired).toMatchObject({ exp: 0, valid: false })
    const withoutExpiry = await registry.call(
      "tool_jwt_decode",
      { token: token({ sub: "a" }) },
      context,
    )
    expect(withoutExpiry).toEqual({
      header: { alg: "HS256", typ: "JWT" },
      payload: { sub: "a" },
      valid: true,
    })
  })

  it("rejects malformed segments, non-object JSON, and invalid exp claims", async () => {
    await expect(
      registry.call("tool_jwt_decode", { token: "not-a-jwt" }, context),
    ).rejects.toMatchObject({ code: -32602, message: "Invalid JWT" })
    const arrayPayload = `${Buffer.from("{}").toString("base64url")}.${Buffer.from("[]").toString("base64url")}.x`
    await expect(
      registry.call("tool_jwt_decode", { token: arrayPayload }, context),
    ).rejects.toMatchObject({ code: -32602, message: "Invalid JWT" })
    await expect(
      registry.call("tool_jwt_decode", { token: token({ exp: "soon" }) }, context),
    ).rejects.toMatchObject({ code: -32602, message: "Invalid JWT" })
  })
})
