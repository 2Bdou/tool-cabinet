import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it, vi } from "vitest"
import { startDevServer } from "../../src/mcp/dev-server"
import type { Server } from "node:http"

let server: Server | undefined
let directory: string | undefined
const previous = { audit: process.env.MCP_AUDIT_LOG, keys: process.env.TOOL_CABINET_KEYS_FILE }

afterEach(async () => {
  if (server) {
    server.closeAllConnections()
    await new Promise<void>((resolve) => server?.close(() => resolve()))
  }
  server = undefined
  if (directory) await rm(directory, { recursive: true, force: true })
  directory = undefined
  if (previous.audit === undefined) delete process.env.MCP_AUDIT_LOG
  else process.env.MCP_AUDIT_LOG = previous.audit
  if (previous.keys === undefined) delete process.env.TOOL_CABINET_KEYS_FILE
  else process.env.TOOL_CABINET_KEYS_FILE = previous.keys
})

describe("Node development HTTP server", () => {
  it("serves real requests and closes cleanly", async () => {
    directory = await mkdtemp(join(tmpdir(), "tool-cabinet-dev-unit-"))
    process.env.TOOL_CABINET_KEYS_FILE = join(directory, "keys.json")
    process.env.MCP_AUDIT_LOG = "false"
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined)
    server = await startDevServer(0)
    const address = server.address()
    if (typeof address !== "object" || !address) throw new Error("Missing address")
    const base = `http://127.0.0.1:${address.port}`
    expect(log).toHaveBeenCalledWith(`MCP HTTP server listening on ${base}/mcp`)

    const ping = await fetch(`${base}/mcp`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" }),
    })
    await expect(ping.json()).resolves.toEqual({ jsonrpc: "2.0", id: 1, result: {} })
    expect((await fetch(`${base}/mcp`, { method: "OPTIONS" })).status).toBe(204)
    await expect(
      fetch(`${base}/health`).then((response) => response.json()),
    ).resolves.toMatchObject({ status: "ok" })
  })
})
