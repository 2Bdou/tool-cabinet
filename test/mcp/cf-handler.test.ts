import { describe, expect, it, vi } from "vitest"
import worker, { createApplicationHandler, createWorkerApplication } from "../../src/mcp/cf-handler"
import type { WorkerEnv } from "../../src/mcp/cf-handler"
import { ApiKeyAuthenticator } from "../../src/mcp/auth"
import type { D1Statement } from "../../src/mcp/audit"
import { PrometheusMetrics } from "../../src/mcp/metrics"
import { createDefaultServer } from "../../src/mcp/runtime"

const call = JSON.stringify({
  jsonrpc: "2.0",
  id: 1,
  method: "tools/call",
  params: {
    name: "tool_uuid_generate",
    arguments: { count: 1 },
  },
})

function request(path: string, init: RequestInit = {}): Request {
  return new Request(`https://worker.example${path}`, init)
}

describe("Cloudflare application routes", () => {
  it("serves health, SSE discovery, metrics, and 404/method responses", async () => {
    const metrics = new PrometheusMetrics()
    const authenticator = new ApiKeyAuthenticator()
    const handler = createApplicationHandler({
      server: createDefaultServer(),
      authenticator,
      metrics,
    })
    const health = await handler(request("/health/"))
    expect(health.status).toBe(200)
    await expect(health.json()).resolves.toEqual({
      status: "ok",
      toolCategories: 14,
      operations: 17,
    })
    expect((await handler(request("/health", { method: "POST" }))).status).toBe(405)
    expect((await handler(request("/metrics", { method: "POST" }))).status).toBe(405)
    expect((await handler(request("/sse", { method: "POST" }))).status).toBe(405)
    expect((await handler(request("/missing"))).status).toBe(404)

    const sse = await handler(request("/sse"))
    expect(sse.headers.get("content-type")).toContain("text/event-stream")
    expect(await sse.text()).toContain("event: endpoint\ndata: /mcp")
    const scrape = await handler(request("/metrics"))
    expect(scrape.headers.get("content-type")).toContain("text/plain")
    expect(await scrape.text()).toContain("# TYPE mcp_tools_calls_total counter")
  })

  it("enforces admin scope on the metrics endpoint", async () => {
    const authenticator = new ApiKeyAuthenticator([
      { id: "reader", key: "read", scopes: ["tools:read"] },
      { id: "admin", key: "admin", scopes: ["admin"] },
    ])
    const handler = createApplicationHandler({
      server: createDefaultServer(),
      authenticator,
      metrics: new PrometheusMetrics(),
    })
    expect((await handler(request("/metrics"))).status).toBe(401)
    const denied = await handler(request("/metrics", { headers: { "x-api-key": "read" } }))
    expect(denied.status).toBe(403)
    await expect(denied.json()).resolves.toEqual({
      error: "Insufficient scope: admin is required",
    })
    const allowed = await handler(
      request("/metrics", {
        headers: { "x-api-key": "admin", "cf-connecting-ip": "192.0.2.1", "user-agent": "scraper" },
      }),
    )
    expect(allowed.status).toBe(200)
  })

  it("contains unexpected authenticator failures on metrics", async () => {
    const authenticator = {
      authenticate: async () => {
        throw new Error("private")
      },
    }
    const handler = createApplicationHandler({
      server: createDefaultServer(),
      authenticator,
      metrics: new PrometheusMetrics(),
    })
    const response = await handler(request("/metrics"))
    expect(response.status).toBe(500)
    await expect(response.json()).resolves.toEqual({ error: "Internal server error" })
  })
})

describe("Cloudflare Worker runtime", () => {
  it("handles MCP calls and records metrics without requiring bindings in local mode", async () => {
    const handler = createWorkerApplication({ MCP_ALLOW_ANONYMOUS: "true" })
    const response = await handler(
      request("/mcp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: call,
      }),
    )
    expect(response.status).toBe(200)
    const payload = (await response.json()) as {
      result: { structuredContent: { uuids: string[] } }
    }
    expect(payload.result.structuredContent.uuids).toHaveLength(1)
    const metrics = await handler(request("/metrics"))
    expect(await metrics.text()).toContain(
      'mcp_tools_calls_total{status="success",tool="tool_uuid_generate"} 1',
    )
  })

  it("uses KV for rate limits and audit and D1 for persistent audit", async () => {
    const values = new Map<string, string>()
    const kvPut = vi
      .fn<(key: string, value: string, options?: { expirationTtl?: number }) => Promise<void>>()
      .mockImplementation(async (key: string, value: string) => {
        values.set(key, value)
      })
    const kv = { get: async (key: string) => values.get(key) ?? null, put: kvPut }
    const run = vi.fn<() => Promise<unknown>>().mockResolvedValue({})
    const statement: D1Statement = { bind: () => statement, run }
    const prepare = vi.fn<(sql: string) => D1Statement>().mockReturnValue(statement)
    const handler = createWorkerApplication({
      KV: kv,
      D1: { prepare },
      RATE_LIMIT_PER_MINUTE: "1",
      MCP_ALLOW_ANONYMOUS: "true",
    })
    await handler(
      request("/mcp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: call,
      }),
    )
    const limited = await handler(
      request("/mcp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: call,
      }),
    )
    await expect(limited.json()).resolves.toMatchObject({ error: { code: -32005 } })
    expect(kvPut).toHaveBeenCalledWith(
      expect.stringContaining("mcp:audit:"),
      expect.stringContaining("tool_uuid_generate"),
      { expirationTtl: 2_592_000 },
    )
    expect(prepare).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO mcp_audit_events"))
    expect(run).toHaveBeenCalled()
  })

  it("supports Redis configuration, origin policy, and fail-open settings", async () => {
    const originalFetch = globalThis.fetch
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ result: [1, 1000] })))
    globalThis.fetch = fetchMock
    try {
      const handler = createWorkerApplication({
        MCP_ALLOW_ANONYMOUS: "true",
        UPSTASH_REDIS_REST_URL: "https://redis",
        UPSTASH_REDIS_REST_TOKEN: "token",
        KV_RATE_LIMIT_FAIL_CLOSED: "false",
        MCP_ALLOWED_ORIGINS: "https://one.example, https://two.example",
      })
      const denied = await handler(
        request("/mcp", {
          method: "POST",
          headers: { "content-type": "application/json", origin: "https://evil.example" },
          body: call,
        }),
      )
      expect(denied.status).toBe(403)
      const response = await handler(
        request("/mcp", {
          method: "POST",
          headers: { "content-type": "application/json", origin: "https://one.example" },
          body: call,
        }),
      )
      expect(response.headers.get("access-control-allow-origin")).toBe("https://one.example")
      expect(fetchMock).toHaveBeenCalledWith(
        "https://redis",
        expect.objectContaining({ method: "POST" }),
      )
    } finally {
      globalThis.fetch = originalFetch
    }
  })

  it("validates worker rate configuration and caches each environment object", async () => {
    expect(() => createWorkerApplication({ RATE_LIMIT_PER_MINUTE: "0" })).toThrow("positive")
    expect(() => createWorkerApplication({ RATE_LIMIT_PER_MINUTE: "bad" })).toThrow("positive")
    const env: WorkerEnv = {}
    const first = await worker.fetch(request("/health"), env)
    const second = await worker.fetch(request("/health"), env)
    expect(await first.json()).toEqual(await second.json())
  })

  it("rejects anonymous MCP calls with the default Worker configuration", async () => {
    const handler = createWorkerApplication({})
    const response = await handler(
      request("/mcp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: call,
      }),
    )
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      jsonrpc: "2.0",
      id: 1,
      error: { code: -32001, message: "Authentication required" },
    })
  })

  it("allows MCP calls when anonymous access is explicitly enabled", async () => {
    const handler = createWorkerApplication({ MCP_ALLOW_ANONYMOUS: "true" })
    const response = await handler(
      request("/mcp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: call,
      }),
    )
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      jsonrpc: "2.0",
      id: 1,
      result: { structuredContent: { uuids: [expect.any(String)] } },
    })
  })
})
