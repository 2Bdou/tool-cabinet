import { describe, expect, it } from "vitest"
import {
  SUPPORTED_PROTOCOL_VERSIONS,
  isJsonRpcId,
  isJsonRpcNotification,
  isJsonRpcRequest,
  isJsonRpcResponse,
  isRecord,
  isSupportedProtocolVersion,
} from "../../src/mcp/types"

describe("JSON-RPC type guards", () => {
  it("recognizes records, valid ids, and supported protocol versions", () => {
    expect(isRecord({})).toBe(true)
    expect(isRecord(null)).toBe(false)
    expect(isRecord([])).toBe(false)
    expect(isRecord("x")).toBe(false)
    expect([null, "a", 0, -1, 1.5].every(isJsonRpcId)).toBe(true)
    expect([undefined, Number.NaN, Infinity, {}, true].every((value) => !isJsonRpcId(value))).toBe(
      true,
    )
    for (const version of SUPPORTED_PROTOCOL_VERSIONS)
      expect(isSupportedProtocolVersion(version)).toBe(true)
    expect(isSupportedProtocolVersion("1.0")).toBe(false)
    expect(isSupportedProtocolVersion(undefined)).toBe(false)
  })

  it("distinguishes requests and notifications and validates params", () => {
    const request = { jsonrpc: "2.0", id: 1, method: "ping", params: {} }
    expect(isJsonRpcRequest(request)).toBe(true)
    expect(isJsonRpcNotification(request)).toBe(false)
    expect(isJsonRpcNotification({ jsonrpc: "2.0", method: "notifications/initialized" })).toBe(
      true,
    )
    expect(isJsonRpcRequest({ jsonrpc: "2.0", id: null, method: "x", params: [] })).toBe(true)
    expect(isJsonRpcRequest({ jsonrpc: "2.0", id: 1, method: "x", params: undefined })).toBe(true)
    for (const invalid of [
      null,
      [],
      {},
      { jsonrpc: "1.0", id: 1, method: "x" },
      { jsonrpc: "2.0", method: "x" },
      { jsonrpc: "2.0", id: true, method: "x" },
      { jsonrpc: "2.0", id: 1, method: 1 },
      { jsonrpc: "2.0", id: 1, method: "x", params: "bad" },
    ])
      expect(isJsonRpcRequest(invalid)).toBe(false)
    expect(isJsonRpcNotification({ jsonrpc: "2.0", method: "x", params: null })).toBe(false)
  })

  it("validates success and error responses including ambiguous responses", () => {
    expect(isJsonRpcResponse({ jsonrpc: "2.0", id: 1, result: null })).toBe(true)
    expect(
      isJsonRpcResponse({ jsonrpc: "2.0", id: "x", error: { code: -32603, message: "x" } }),
    ).toBe(true)
    expect(isJsonRpcResponse({ jsonrpc: "2.0", id: 1, result: {}, error: {} })).toBe(false)
    expect(isJsonRpcResponse({ jsonrpc: "2.0", id: 1 })).toBe(false)
    expect(isJsonRpcResponse({ jsonrpc: "2.0", id: 1, error: null })).toBe(false)
    expect(isJsonRpcResponse({ jsonrpc: "2.0", id: 1, error: { code: "x", message: "x" } })).toBe(
      false,
    )
    expect(
      isJsonRpcResponse({ jsonrpc: "2.0", id: 1, error: { code: Number.NaN, message: "x" } }),
    ).toBe(false)
    expect(isJsonRpcResponse({ jsonrpc: "2.0", id: 1, error: { code: -1, message: 1 } })).toBe(
      false,
    )
    expect(
      isJsonRpcResponse({ jsonrpc: "2.0", id: 1, error: { code: -1, message: "x", data: null } }),
    ).toBe(true)
    expect(isJsonRpcResponse(null)).toBe(false)
  })
})
