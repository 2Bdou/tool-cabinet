import { spawn } from "node:child_process"
import type { ChildProcessWithoutNullStreams } from "node:child_process"
import { once } from "node:events"
import { createInterface } from "node:readline"
import type { Interface } from "node:readline"
import { afterEach, describe, expect, it } from "vitest"

let child: ChildProcessWithoutNullStreams | undefined
let lines: Interface | undefined

afterEach(async () => {
  lines?.close()
  if (child && child.exitCode === null) {
    child.kill("SIGTERM")
    await once(child, "close")
  }
  child = undefined
})

function start(): void {
  child = spawn(process.execPath, ["bin/mcp-server.js"], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      MCP_AUDIT_LOG: "false",
      TOOL_CABINET_KEYS_FILE: "/nonexistent/mcp-integration-keys.json",
    },
    stdio: ["pipe", "pipe", "pipe"],
  })
  lines = createInterface({ input: child.stdout })
}

async function request(
  payload: unknown,
  framing: "newline" | "content-length" = "newline",
): Promise<Record<string, unknown>> {
  if (!child || !lines) throw new Error("Child not started")
  const json = JSON.stringify(payload)
  const next = once(lines, "line", { signal: AbortSignal.timeout(5000) }) as Promise<[string]>
  const input =
    framing === "newline"
      ? `${json}\n`
      : `Content-Length: ${Buffer.byteLength(json)}\r\n\r\n${json}`
  child.stdin.write(input)
  const [line] = await next
  return JSON.parse(line) as Record<string, unknown>
}

describe("STDIO process integration", () => {
  it("initializes, lists operations, and calls a tool over newline JSON", async () => {
    start()
    expect(
      await request({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
    ).toMatchObject({ id: 1, result: { protocolVersion: "2025-06-18" } })
    const list = await request({ jsonrpc: "2.0", id: 2, method: "tools/list" })
    expect(list.result).toMatchObject({ tools: expect.any(Array) })
    expect((list.result as { tools: unknown[] }).tools).toHaveLength(17)
    const result = await request({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "tool_uuid_generate",
        arguments: { count: 2 },
      },
    })
    expect(result).toMatchObject({
      id: 3,
      result: { structuredContent: { uuids: expect.any(Array) } },
    })
    expect(
      (result.result as { structuredContent: { uuids: string[] } }).structuredContent.uuids,
    ).toHaveLength(2)
  })

  it("returns parse errors and continues serving subsequent requests", async () => {
    start()
    if (!child || !lines) throw new Error("Child not started")
    const next = once(lines, "line", { signal: AbortSignal.timeout(5000) }) as Promise<[string]>
    child.stdin.write("not-json\n")
    const [line] = await next
    expect(JSON.parse(line)).toMatchObject({ id: null, error: { code: -32700 } })
    expect(await request({ jsonrpc: "2.0", id: 9, method: "ping" })).toEqual({
      jsonrpc: "2.0",
      id: 9,
      result: {},
    })
  })

  it("reads Content-Length framing including split writes", async () => {
    start()
    if (!child) throw new Error("Child not started")
    const json = JSON.stringify({ jsonrpc: "2.0", id: "frame", method: "ping" })
    const chunks: Buffer[] = []
    child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk))
    const closed = once(child, "close", { signal: AbortSignal.timeout(5000) })
    child.stdin.write(`Content-Length: ${Buffer.byteLength(json)}\r\n\r\n${json.slice(0, 5)}`)
    child.stdin.end(json.slice(5))
    await closed
    const output = Buffer.concat(chunks).toString("utf8")
    expect(output).toContain("Content-Length:")
    expect(output).toContain('{"jsonrpc":"2.0","id":"frame","result":{}}')
  }, 10_000)
})
