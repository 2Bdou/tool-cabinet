import { describe, expect, it } from "vitest"
import { McpError, McpErrorCode, toJsonRpcErrorResponse, toMcpError } from "../../src/mcp/errors"

describe("MCP errors", () => {
  it("creates every standard error with its stable code and optional data", () => {
    expect(McpError.parse().toJSON()).toEqual({ code: -32700, message: "Parse error" })
    expect(McpError.invalidRequest().code).toBe(McpErrorCode.InvalidRequest)
    expect(McpError.methodNotFound().message).toBe("Method not found")
    expect(McpError.methodNotFound("x").message).toBe("Method not found: x")
    expect(McpError.invalidParams().code).toBe(-32602)
    expect(McpError.internal().code).toBe(-32603)
    expect(McpError.authentication().code).toBe(-32001)
    expect(McpError.authorization().code).toBe(-32003)
    expect(McpError.rateLimit("slow", { retry: 1 }).toJSON()).toEqual({
      code: -32005,
      message: "slow",
      data: { retry: 1 },
    })
  })

  it("preserves existing MCP errors and hides internal details by default", () => {
    const original = new McpError(-32602, "bad", { field: "x" })
    expect(original.name).toBe("McpError")
    expect(toMcpError(original)).toBe(original)
    expect(toMcpError(new Error("database password"))).toMatchObject({
      code: -32603,
      message: "Internal server error",
    })
    expect(toMcpError("failure", { exposeInternalErrors: true })).toMatchObject({ code: -32603 })
    expect(toMcpError(new Error("visible"), { exposeInternalErrors: true }).message).toBe(
      "Internal server error: visible",
    )
    expect(toMcpError(new Error(), { exposeInternalErrors: true }).message).toBe(
      "Internal server error",
    )
  })

  it("serializes protocol responses without stack traces", () => {
    expect(toJsonRpcErrorResponse("req-1", McpError.invalidParams("bad", { field: "x" }))).toEqual({
      jsonrpc: "2.0",
      id: "req-1",
      error: { code: -32602, message: "bad", data: { field: "x" } },
    })
    expect(JSON.stringify(toJsonRpcErrorResponse(null, new Error("secret")))).not.toContain(
      "secret",
    )
  })
})
