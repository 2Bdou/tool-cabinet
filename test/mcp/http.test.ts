import { describe, expect, it } from "vitest"
import { ApiKeyAuthenticator } from "../../src/mcp/auth"
import { createDefaultServer } from "../../src/mcp/runtime"
import { McpServer } from "../../src/mcp/server"
import { createMcpFetchHandler } from "../../src/mcp/transports/http"
import type { RequestContext, TransportRequestContext } from "../../src/mcp/types"

const ping = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" })
const context: RequestContext = {
  keyId: null,
  scopes: new Set(["tools:read", "tools:call", "admin"]),
  ip: null,
  userAgent: null,
  headers: new Headers(),
  anonymous: true,
}

function post(
  body = ping,
  headers: Record<string, string> = { "content-type": "application/json" },
): Request {
  return new Request("https://mcp.example/mcp", { method: "POST", headers, body })
}

describe("HTTP transport policy", () => {
  it("handles CORS preflight, wildcard origins, and security headers", async () => {
    const handler = createMcpFetchHandler(createDefaultServer())
    const response = await handler(
      new Request("https://mcp.example/mcp", {
        method: "OPTIONS",
        headers: { origin: "https://agent.example", "mcp-protocol-version": "2024-11-05" },
      }),
    )
    expect(response.status).toBe(204)
    expect(response.headers.get("access-control-allow-origin")).toBe("*")
    expect(response.headers.get("mcp-protocol-version")).toBe("2024-11-05")
    expect(response.headers.get("x-content-type-options")).toBe("nosniff")
    expect(response.headers.get("vary")).toBe("Accept")

    const noOrigin = await handler(new Request("https://mcp.example/mcp", { method: "OPTIONS" }))
    expect(noOrigin.headers.get("access-control-allow-origin")).toBe("*")
    expect(noOrigin.headers.get("mcp-protocol-version")).toBe("2025-06-18")
  })

  it("allows explicit origins and rejects all others before parsing", async () => {
    const handler = createMcpFetchHandler(createDefaultServer(), {
      allowedOrigins: ["https://allowed.example"],
    })
    const allowed = await handler(
      new Request("https://mcp.example/mcp", {
        method: "OPTIONS",
        headers: { origin: "https://allowed.example" },
      }),
    )
    expect(allowed.headers.get("access-control-allow-origin")).toBe("https://allowed.example")
    expect(allowed.headers.get("vary")).toBe("Accept, Origin")
    const denied = await handler(
      new Request("https://mcp.example/mcp", {
        method: "POST",
        headers: { origin: "https://evil.example" },
        body: "not json",
      }),
    )
    expect(denied.status).toBe(403)
    await expect(denied.json()).resolves.toMatchObject({ error: { code: -32600 } })
    const noOrigin = await handler(post())
    expect(noOrigin.headers.has("access-control-allow-origin")).toBe(false)
  })

  it("rejects unsupported methods and content types with useful statuses", async () => {
    const handler = createMcpFetchHandler(createDefaultServer())
    const get = await handler(new Request("https://mcp.example/mcp"))
    expect(get.status).toBe(405)
    expect(get.headers.get("allow")).toBe("POST, OPTIONS")
    const invalid = await handler(post("x", { "content-type": "text/plain" }))
    expect(invalid.status).toBe(415)
    expect(() => createMcpFetchHandler(createDefaultServer(), { maxBodyBytes: 0 })).toThrow(
      "positive integer",
    )
  })

  it("accepts JSON media suffixes, omitted content type, and curl form content type", async () => {
    const handler = createMcpFetchHandler(createDefaultServer())
    const contentTypes: Record<string, string>[] = [
      { "content-type": "application/mcp+json" },
      { "content-type": "application/json" },
      { "content-type": "application/x-www-form-urlencoded" },
    ]
    for (const headers of contentTypes) {
      const response = await handler(post(ping, headers))
      expect(response.status).toBe(200)
      await expect(response.json()).resolves.toEqual({ jsonrpc: "2.0", id: 1, result: {} })
    }

    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode(ping))
        controller.close()
      },
    })
    const withoutContentType = new Request("https://mcp.example/mcp", {
      method: "POST",
      body,
      duplex: "half",
    } as RequestInit)
    expect(withoutContentType.headers.has("content-type")).toBe(false)
    const omittedResponse = await handler(withoutContentType)
    expect(omittedResponse.status).toBe(200)
    await expect(omittedResponse.json()).resolves.toEqual({
      jsonrpc: "2.0",
      id: 1,
      result: {},
    })
  })
})

describe("HTTP body and protocol handling", () => {
  it("returns JSON-RPC parse errors and accepts notifications without a response body", async () => {
    const handler = createMcpFetchHandler(createDefaultServer())
    const malformed = await handler(post("{"))
    expect(malformed.status).toBe(200)
    await expect(malformed.json()).resolves.toMatchObject({ error: { code: -32700 } })
    const notification = await handler(
      post(JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })),
    )
    expect(notification.status).toBe(202)
    expect(await notification.text()).toBe("")
  })

  it("rejects oversized declared and streamed bodies", async () => {
    const handler = createMcpFetchHandler(createDefaultServer(), { maxBodyBytes: 8 })
    const declared = await handler(
      post(ping, { "content-type": "application/json", "content-length": "100" }),
    )
    expect(declared.status).toBe(413)
    const streamed = await handler(post(ping))
    expect(streamed.status).toBe(413)
    await expect(streamed.json()).resolves.toMatchObject({
      error: { message: "Request body is too large" },
    })
  })

  it("maps stream failures to a body-read error", async () => {
    const body = new ReadableStream<Uint8Array>({
      pull: () => {
        throw new Error("read failed")
      },
    })
    const request = new Request("https://mcp.example/mcp", {
      method: "POST",
      body,
      duplex: "half",
    } as RequestInit)
    const response = await createMcpFetchHandler(createDefaultServer())(request)
    expect(response.status).toBe(400)
    await expect(response.json()).resolves.toMatchObject({
      error: { message: "Unable to read request body" },
    })
  })

  it("returns a single SSE message when negotiated and mirrors initialize version", async () => {
    const handler = createMcpFetchHandler(createDefaultServer())
    const initialize = JSON.stringify({
      jsonrpc: "2.0",
      id: "init",
      method: "initialize",
      params: { protocolVersion: "2024-11-05" },
    })
    const response = await handler(
      post(initialize, {
        "content-type": "application/json",
        accept: "application/json, text/event-stream; q=1",
      }),
    )
    expect(response.headers.get("content-type")).toContain("text/event-stream")
    expect(response.headers.get("mcp-protocol-version")).toBe("2024-11-05")
    const text = await response.text()
    expect(text).toContain("event: message\n")
    expect(text).toContain('"id":"init"')
  })

  it("contains unexpected server failures as internal JSON-RPC errors", async () => {
    const server = {
      handleMessage: async () => {
        throw new Error("crash")
      },
    } as unknown as McpServer
    const response = await createMcpFetchHandler(server)(post())
    await expect(response.json()).resolves.toMatchObject({ error: { code: -32603 } })
  })

  it("treats a POST with no body as an empty JSON parse error", async () => {
    const request = new Request("https://mcp.example/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
    })
    expect(request.body).toBeNull()
    const response = await createMcpFetchHandler(createDefaultServer())(request)
    await expect(response.json()).resolves.toMatchObject({ error: { code: -32700 } })
  })

  it("still reports an oversized body when cancelling the reader rejects", async () => {
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(16))
      },
      cancel: () => Promise.reject(new Error("cancel failed")),
    })
    const request = new Request("https://mcp.example/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
      duplex: "half",
    } as RequestInit)
    const response = await createMcpFetchHandler(createDefaultServer(), { maxBodyBytes: 8 })(request)
    expect(response.status).toBe(413)
    await expect(response.json()).resolves.toMatchObject({
      error: { code: -32600, message: "Request body is too large" },
    })
  })
})

describe("HTTP caller context", () => {
  it("extracts platform IP, forwarded IP, real IP, and user agent", async () => {
    const seen: TransportRequestContext[] = []
    const authenticator = {
      authenticate: async (value: TransportRequestContext = {}) => {
        seen.push(value)
        return context
      },
    }
    const handler = createMcpFetchHandler(createDefaultServer({ authenticator }))
    await handler(
      post(ping, {
        "content-type": "application/json",
        "cf-connecting-ip": "192.0.2.1",
        "user-agent": "agent",
        "x-forwarded-for": "198.51.100.1, 10.0.0.1",
      }),
    )
    expect(seen[0]).toMatchObject({ ip: "192.0.2.1", userAgent: "agent" })
    await handler(
      post(ping, {
        "content-type": "application/json",
        "x-forwarded-for": "198.51.100.2, 10.0.0.1",
      }),
    )
    expect(seen[1]?.ip).toBe("198.51.100.2")
    await handler(post(ping, { "content-type": "application/json", "x-real-ip": "203.0.113.4" }))
    expect(seen[2]?.ip).toBe("203.0.113.4")
    const custom = createMcpFetchHandler(createDefaultServer({ authenticator }), {
      getClientIp: () => "192.0.2.99",
    })
    await custom(post())
    expect(seen[3]?.ip).toBe("192.0.2.99")
    expect(seen[3]?.userAgent).toBeNull()
  })

  it("passes authentication failures through standard JSON-RPC responses", async () => {
    const server = createDefaultServer({
      authenticator: new ApiKeyAuthenticator([{ id: "a", key: "secret", scopes: ["admin"] }]),
    })
    const response = await createMcpFetchHandler(server)(post())
    await expect(response.json()).resolves.toMatchObject({ error: { code: -32001 } })
  })
})
