import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterAll, beforeAll, describe, expect, it } from "vitest"
import { startDevServer } from "../../src/mcp/dev-server"
import type { Server } from "node:http"

let server: Server
let baseUrl: string
let directory: string
const previous = { audit: process.env.MCP_AUDIT_LOG, keys: process.env.TOOL_CABINET_KEYS_FILE }

beforeAll(async () => {
  directory = await mkdtemp(join(tmpdir(), "tool-cabinet-http-"))
  process.env.MCP_AUDIT_LOG = "false"
  process.env.TOOL_CABINET_KEYS_FILE = join(directory, "keys.json")
  server = await startDevServer(0)
  const address = server.address()
  if (typeof address !== "object" || !address) throw new Error("Missing server address")
  baseUrl = `http://127.0.0.1:${address.port}`
})

afterAll(async () => {
  server.closeAllConnections()
  await new Promise<void>((resolve) => server.close(() => resolve()))
  await rm(directory, { recursive: true, force: true })
  if (previous.audit === undefined) delete process.env.MCP_AUDIT_LOG
  else process.env.MCP_AUDIT_LOG = previous.audit
  if (previous.keys === undefined) delete process.env.TOOL_CABINET_KEYS_FILE
  else process.env.TOOL_CABINET_KEYS_FILE = previous.keys
})

describe("HTTP server integration", () => {
  it("serves the exact curl-compatible tools/call flow", async () => {
    const response = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "tool_uuid_generate",
          arguments: { count: 2 },
        },
      }),
    })
    expect(response.status).toBe(200)
    const payload = (await response.json()) as {
      result: { structuredContent: { uuids: string[] } }
    }
    expect(payload.result.structuredContent.uuids).toHaveLength(2)
  })

  it("serves health, SSE, metrics, and JSON parse errors", async () => {
    await expect(
      fetch(`${baseUrl}/health`).then((response) => response.json()),
    ).resolves.toMatchObject({ status: "ok" })
    expect(await fetch(`${baseUrl}/sse`).then((response) => response.text())).toContain(
      "event: endpoint",
    )
    expect(await fetch(`${baseUrl}/metrics`).then((response) => response.text())).toContain(
      "mcp_tools_duration_ms",
    )
    const malformed = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{",
    })
    await expect(malformed.json()).resolves.toMatchObject({ error: { code: -32700 } })
  })

  it("rejects local requests carrying an Origin when allowed origins are empty", async () => {
    const response = await fetch(`${baseUrl}/mcp`, {
      method: "POST",
      headers: {
        origin: "https://agent.example",
        "content-type": "application/json",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 3, method: "ping" }),
    })
    expect(response.status).toBe(403)
    await expect(response.json()).resolves.toMatchObject({
      error: { code: -32600, message: "Origin is not allowed" },
    })
  })
})
