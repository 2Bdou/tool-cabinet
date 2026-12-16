import { describe, expect, it, vi } from "vitest"
import { z } from "zod"
import { ApiKeyAuthenticator } from "../../src/mcp/auth"
import { McpError } from "../../src/mcp/errors"
import { PrometheusMetrics } from "../../src/mcp/metrics"
import { ToolRegistry } from "../../src/mcp/registry"
import { createDefaultServer } from "../../src/mcp/runtime"
import { McpServer } from "../../src/mcp/server"
import { TOOL_OPERATION_COUNT } from "../../src/mcp/tools"
import type { AuditEvent } from "../../src/mcp/audit"
import type { McpTelemetry } from "../../src/mcp/telemetry"
import type { JsonRpcResponse } from "../../src/mcp/types"

function request(id: number | string, method: string, params?: unknown) {
  return { jsonrpc: "2.0" as const, id, method, ...(params === undefined ? {} : { params }) }
}

function resultOf(response: JsonRpcResponse | null): Record<string, unknown> {
  if (
    !response ||
    !("result" in response) ||
    typeof response.result !== "object" ||
    response.result === null
  ) {
    throw new Error(`Expected result response: ${JSON.stringify(response)}`)
  }
  return response.result as Record<string, unknown>
}

const reader = { id: "reader", key: "read", scopes: ["tools:read"] as const }
const caller = { id: "caller", key: "call", scopes: ["tools:read", "tools:call"] as const }
const authHeaders = (key: string) => ({ headers: new Headers({ "x-api-key": key }) })

describe("McpServer protocol", () => {
  it("initializes with supported and fallback protocol versions", async () => {
    const server = createDefaultServer()
    const initialized = resultOf(
      await server.handleMessage(
        request(1, "initialize", {
          protocolVersion: "2024-11-05",
          capabilities: {},
          clientInfo: { name: "test", version: "1" },
        }),
      ),
    )
    expect(initialized).toMatchObject({
      protocolVersion: "2024-11-05",
      capabilities: {
        tools: { listChanged: false },
        resources: { listChanged: false },
        prompts: { listChanged: false },
      },
      serverInfo: { name: "tool-cabinet-mcp", version: "0.1.0" },
    })
    expect(initialized.instructions).toContain("JWT")
    const fallback = resultOf(
      await server.handleMessage(request(2, "initialize", { protocolVersion: "2099-01-01" })),
    )
    expect(fallback.protocolVersion).toBe("2025-06-18")
    const omitted = resultOf(await server.handleMessage(request(3, "initialize")))
    expect(omitted.protocolVersion).toBe("2025-06-18")
  })

  it("rejects invalid initialize parameters and protocol version types", async () => {
    const server = createDefaultServer()
    await expect(server.handleMessage(request(1, "initialize", []))).resolves.toMatchObject({
      error: { code: -32602, message: "Invalid initialize params" },
    })
    await expect(
      server.handleMessage(request(2, "initialize", { protocolVersion: 1 })),
    ).resolves.toMatchObject({ error: { code: -32602, message: "Invalid protocol version" } })
  })

  it("handles ping, notifications, invalid requests, batches, and unknown methods", async () => {
    const server = createDefaultServer()
    await expect(server.handleMessage(request(1, "ping"))).resolves.toEqual({
      jsonrpc: "2.0",
      id: 1,
      result: {},
    })
    await expect(
      server.handleMessage({ jsonrpc: "2.0", method: "notifications/initialized" }),
    ).resolves.toBeNull()
    await expect(server.handleMessage([])).resolves.toMatchObject({
      id: null,
      error: { code: -32600 },
    })
    await expect(server.handleMessage({ jsonrpc: "2.0", method: "missing" })).resolves.toBeNull()
    await expect(
      server.handleMessage({ jsonrpc: "2.0", id: "x", method: 1 }),
    ).resolves.toMatchObject({ id: "x", error: { code: -32600 } })
    await expect(server.handleMessage(request(2, "missing/method"))).resolves.toMatchObject({
      error: { code: -32601 },
    })
    await expect(
      server.handleMessage(request(3, "notifications/initialized")),
    ).resolves.toMatchObject({ error: { code: -32601 } })
  })

  it("lists all 17 operations across 14 tool categories", async () => {
    const server = createDefaultServer()
    const result = resultOf(await server.handleMessage(request(1, "tools/list")))
    const tools = result.tools as { name: string }[]
    expect(tools).toHaveLength(TOOL_OPERATION_COUNT)
    expect(tools).toHaveLength(17)
    expect(new Set(tools.map((tool) => tool.name)).size).toBe(17)
    expect(tools.map((tool) => tool.name)).toContain("tool_html_decode")
  })

  it("enforces tools:read and tools:call independently", async () => {
    const server = createDefaultServer({
      authenticator: new ApiKeyAuthenticator([reader, caller]),
    })
    await expect(server.handleMessage(request(1, "tools/list"))).resolves.toMatchObject({
      error: { code: -32001 },
    })
    await expect(
      server.handleMessage(request(2, "tools/list"), authHeaders("call")),
    ).resolves.toMatchObject({ id: 2, result: { tools: expect.any(Array) } })
    await expect(
      server.handleMessage(
        request(3, "tools/call", {
          name: "tool_uuid_generate",
          arguments: {},
        }),
        authHeaders("read"),
      ),
    ).resolves.toMatchObject({ error: { code: -32003 } })
  })

  it("omits undefined instructions and returns null for an invalid request id", async () => {
    const server = new McpServer({
      registry: new ToolRegistry(),
      serverInfo: { name: "minimal", version: "1" },
    })
    const initialized = resultOf(await server.handleMessage(request(1, "initialize")))
    expect(initialized).not.toHaveProperty("instructions")
    await expect(
      server.handleMessage({ jsonrpc: "2.0", id: true, method: "ping" }),
    ).resolves.toMatchObject({ id: null, error: { code: -32600 } })
  })
})

describe("McpServer tool calls", () => {
  it("returns structured and text content and writes a complete audit event", async () => {
    const write = vi.fn<(event: AuditEvent) => Promise<void>>().mockResolvedValue()
    const metrics = new PrometheusMetrics()
    const times = [1000, 1012]
    const server = createDefaultServer({
      auditSink: { write },
      metrics,
      now: () => times.shift() ?? 1012,
    })
    const response = await server.handleMessage(
      request(1, "tools/call", {
        name: "tool_base64_encode",
        arguments: { input: "hello" },
      }),
      { headers: new Headers(), ip: "127.0.0.1", userAgent: "unit-agent" },
    )
    const result = resultOf(response)
    expect(result.structuredContent).toEqual({ output: "aGVsbG8=" })
    expect(result.content).toEqual([{ type: "text", text: '{"output":"aGVsbG8="}' }])
    expect(write).toHaveBeenCalledWith(
      expect.objectContaining({
        timestamp: "1970-01-01T00:00:01.000Z",
        keyId: null,
        ip: "127.0.0.1",
        userAgent: "unit-agent",
        tool: "tool_base64_encode",
        paramsHash: expect.stringMatching(/^[a-f0-9]{64}$/),
        durationMs: 12,
        success: true,
      }),
    )
    expect(
      metrics.counterValue("mcp_tools_calls_total", {
        tool: "tool_base64_encode",
        status: "success",
      }),
    ).toBe(1)
    expect(metrics.durationSnapshot("tool_base64_encode").sum).toBe(12)
  })

  it("validates call params and audits failures without exposing internals", async () => {
    const write = vi.fn<(event: AuditEvent) => Promise<void>>().mockResolvedValue()
    const metrics = new PrometheusMetrics()
    const server = createDefaultServer({ auditSink: { write }, metrics, now: () => 5 })
    await expect(server.handleMessage(request(1, "tools/call"))).resolves.toMatchObject({
      error: { code: -32602 },
    })
    await expect(
      server.handleMessage(request(2, "tools/call", { name: "" })),
    ).resolves.toMatchObject({ error: { code: -32602 } })
    await expect(
      server.handleMessage(request(3, "tools/call", { name: "missing" })),
    ).resolves.toMatchObject({ error: { code: -32602 } })
    expect(write).toHaveBeenCalledOnce()
    expect(write).toHaveBeenLastCalledWith(
      expect.objectContaining({ tool: "missing", success: false, errorCode: -32602 }),
    )
    expect(metrics.counterValue("mcp_errors_total", { code: -32602, method: "tools/call" })).toBe(3)

    const registry = new ToolRegistry()
    registry.register({
      name: "explode",
      inputSchema: z.object({}).strict(),
      outputSchema: z.object({ ok: z.boolean() }).strict(),
      handler: () => {
        throw new Error("secret detail")
      },
    })
    const failing = new McpServer({ registry, serverInfo: { name: "test", version: "1" } })
    const response = await failing.handleMessage(
      request(4, "tools/call", { name: "explode", arguments: {} }),
    )
    expect(response).toMatchObject({ error: { code: -32603, message: "Internal server error" } })
    expect(JSON.stringify(response)).not.toContain("secret detail")
  })

  it("reports audit sink failures through the configured callback", async () => {
    const onAuditError = vi.fn<(error: unknown) => void>()
    const server = createDefaultServer({
      auditSink: {
        write: () => {
          throw new Error("audit down")
        },
      },
      onAuditError,
    })
    await expect(
      server.handleMessage(
        request(1, "tools/call", {
          name: "tool_json_format",
          arguments: { input: "{}", action: "validate" },
        }),
      ),
    ).resolves.toMatchObject({ id: 1 })
    expect(onAuditError).toHaveBeenCalledWith(expect.objectContaining({ message: "audit down" }))
  })

  it("records rate-limit failures and invokes telemetry around dispatch", async () => {
    const metrics = new PrometheusMetrics()
    const check = vi
      .fn<(key: string) => Promise<never>>()
      .mockRejectedValue(new McpError(-32005, "limited"))
    const trace = vi.fn()
    const telemetry: McpTelemetry = {
      trace: (name, attributes, operation) => {
        trace(name, attributes)
        return operation()
      },
    }
    const server = createDefaultServer({ rateLimiter: { check }, metrics, telemetry })
    await expect(server.handleMessage(request(1, "ping"))).resolves.toMatchObject({
      error: { code: -32005 },
    })
    expect(check).toHaveBeenCalledWith("anonymous")
    expect(trace).toHaveBeenCalledWith("mcp.ping", { "mcp.method": "ping" })
    expect(metrics.counterValue("mcp_rate_limited_total")).toBe(1)
    expect(metrics.counterValue("mcp_errors_total", { code: -32005, method: "ping" })).toBe(1)
  })

  it("normalizes random unknown methods in error metrics and telemetry", async () => {
    const metrics = new PrometheusMetrics()
    const trace = vi.fn()
    const telemetry: McpTelemetry = {
      trace: (name, attributes, operation) => {
        trace(name, attributes)
        return operation()
      },
    }
    const server = createDefaultServer({ metrics, telemetry })
    const unknownMethod = `random/${crypto.randomUUID()}`

    const response = await server.handleMessage(request("unknown-method", unknownMethod))
    expect(response).toMatchObject({ error: { code: -32601 } })
    expect(metrics.counterValue("mcp_errors_total", { code: -32601, method: "unknown" })).toBe(1)
    expect(metrics.counterValue("mcp_errors_total", { code: -32601, method: unknownMethod })).toBe(
      0,
    )
    const rendered = metrics.render()
    expect(rendered).toContain('mcp_errors_total{code="-32601",method="unknown"} 1')
    expect(rendered).not.toContain(unknownMethod)
    expect(trace).toHaveBeenCalledOnce()
    expect(trace).toHaveBeenCalledWith("mcp.unknown", { "mcp.method": "unknown" })
  })

  it("does not create tool call or duration series for an unknown tool", async () => {
    const metrics = new PrometheusMetrics()
    const server = createDefaultServer({ metrics })
    const unknownTool = `tool_missing_${crypto.randomUUID()}`

    const response = await server.handleMessage(
      request("unknown-tool", "tools/call", { name: unknownTool, arguments: {} }),
    )
    expect(response).toMatchObject({ error: { code: -32602 } })
    expect(
      metrics.counterValue("mcp_tools_calls_total", { tool: unknownTool, status: "error" }),
    ).toBe(0)
    expect(metrics.durationSnapshot(unknownTool).count).toBe(0)
    expect(metrics.render()).not.toContain(unknownTool)
    expect(metrics.counterValue("mcp_errors_total", { code: -32602, method: "tools/call" })).toBe(1)
    expect(metrics.render()).toContain('mcp_errors_total{code="-32602",method="tools/call"} 1')
  })
})

describe("McpServer resources and prompts", () => {
  it("lists and reads resources with parameter validation", async () => {
    const server = createDefaultServer()
    const list = resultOf(await server.handleMessage(request(1, "resources/list")))
    expect(list.resources).toHaveLength(18)
    const read = resultOf(
      await server.handleMessage(
        request(2, "resources/read", { uri: "tool-cabinet://tools/list" }),
      ),
    )
    expect(read.contents).toHaveLength(1)
    await expect(server.handleMessage(request(3, "resources/read"))).resolves.toMatchObject({
      error: { code: -32602 },
    })
    await expect(
      server.handleMessage(request(4, "resources/read", { uri: "missing" })),
    ).resolves.toMatchObject({ error: { code: -32602 } })
  })

  it("lists and gets prompts and validates argument types", async () => {
    const server = createDefaultServer()
    const list = resultOf(await server.handleMessage(request(1, "prompts/list")))
    expect(list.prompts).toHaveLength(3)
    const prompt = resultOf(
      await server.handleMessage(
        request(2, "prompts/get", {
          name: "tool-cabinet:generate-password",
          arguments: { length: "20" },
        }),
      ),
    )
    expect(prompt.messages).toHaveLength(1)
    await expect(server.handleMessage(request(3, "prompts/get"))).resolves.toMatchObject({
      error: { code: -32602 },
    })
    await expect(
      server.handleMessage(request(4, "prompts/get", { name: "missing" })),
    ).resolves.toMatchObject({ error: { code: -32602 } })
    await expect(
      server.handleMessage(
        request(5, "prompts/get", {
          name: "tool-cabinet:generate-password",
          arguments: [],
        }),
      ),
    ).resolves.toMatchObject({ error: { code: -32602 } })
    await expect(
      server.handleMessage(
        request(6, "prompts/get", {
          name: "tool-cabinet:generate-password",
          arguments: { length: 20 },
        }),
      ),
    ).resolves.toMatchObject({
      error: { code: -32602, message: "Prompt arguments must be strings" },
    })
  })

  it("requires read scope for resource and prompt discovery", async () => {
    const auth = new ApiKeyAuthenticator([
      { id: "call-only", key: "secret", scopes: ["tools:call"] },
    ])
    const server = createDefaultServer({ authenticator: auth })
    for (const [id, method, params] of [
      [1, "resources/list", undefined],
      [2, "resources/read", { uri: "tool-cabinet://tools/list" }],
      [3, "prompts/list", undefined],
      [4, "prompts/get", { name: "tool-cabinet:generate-password" }],
    ] as const) {
      await expect(
        server.handleMessage(request(id, method, params), authHeaders("secret")),
      ).resolves.toMatchObject({ error: { code: -32003 } })
    }
  })
})
