import { spawn } from "node:child_process"
import { once } from "node:events"
import { createInterface } from "node:readline"
import { expect, test } from "@playwright/test"

const calls: Record<string, unknown>[] = [
  { name: "tool_uuid_generate", arguments: { count: 1 } },
  { name: "tool_base64_encode", arguments: { input: "hello" } },
  { name: "tool_base64_decode", arguments: { input: "aGVsbG8=" } },
  { name: "tool_qrcode_generate", arguments: { text: "agent", size: 64 } },
  { name: "tool_hash_compute", arguments: { input: "hello", algorithm: "sha256" } },
  { name: "tool_timestamp_convert", arguments: { input: 0, from: "seconds" } },
  { name: "tool_json_format", arguments: { input: "{}", action: "validate" } },
  { name: "tool_url_encode", arguments: { input: "a b" } },
  { name: "tool_url_decode", arguments: { input: "a%20b" } },
  { name: "tool_password_generate", arguments: { length: 16 } },
  { name: "tool_counter_count", arguments: { text: "agent" } },
  { name: "tool_color_convert", arguments: { input: "#fff", from: "hex", to: "rgb" } },
  {
    name: "tool_jwt_decode",
    arguments: { token: "eyJhbGciOiJub25lIn0.eyJzdWIiOiJhZ2VudCJ9.signature" },
  },
  { name: "tool_case_convert", arguments: { input: "agent flow", to: "camel" } },
  { name: "tool_image_base64", arguments: { dataUrl: "data:image/gif;base64," } },
  { name: "tool_html_encode", arguments: { input: "<agent>" } },
  { name: "tool_html_decode", arguments: { input: "&lt;agent&gt;" } },
]

test("an MCP agent client can discover and execute every operation", async () => {
  test.setTimeout(60_000)
  const child = spawn(process.execPath, ["bin/mcp-server.js"], {
    env: {
      ...process.env,
      MCP_AUDIT_LOG: "false",
      TOOL_CABINET_KEYS_FILE: "/nonexistent/mcp-e2e-keys.json",
    },
    stdio: ["pipe", "pipe", "pipe"],
  })
  const lines = createInterface({ input: child.stdout })
  async function request(
    id: number,
    method: string,
    params?: unknown,
  ): Promise<Record<string, unknown>> {
    const next = once(lines, "line", { signal: AbortSignal.timeout(10_000) }) as Promise<[string]>
    child.stdin.write(
      `${JSON.stringify({ jsonrpc: "2.0", id, method, ...(params === undefined ? {} : { params }) })}\n`,
    )
    const [line] = await next
    return JSON.parse(line) as Record<string, unknown>
  }
  try {
    expect(await request(1, "initialize", { protocolVersion: "2025-06-18" })).toMatchObject({
      result: { serverInfo: { name: "tool-cabinet-mcp" } },
    })
    const list = await request(2, "tools/list")
    const tools = (list.result as { tools: { name: string }[] }).tools
    expect(tools.map((tool) => tool.name).sort()).toEqual(
      calls.map((call) => String(call.name)).sort(),
    )
    for (let index = 0; index < calls.length; index += 1) {
      const response = await request(index + 3, "tools/call", calls[index])
      expect(response, `operation ${String(calls[index]?.name)}`).toMatchObject({
        result: { structuredContent: expect.any(Object) },
      })
      expect(response.error).toBeUndefined()
    }
  } finally {
    lines.close()
    if (child.exitCode === null && child.signalCode === null) {
      const closed = once(child, "close", { signal: AbortSignal.timeout(5000) })
      child.kill("SIGTERM")
      await closed
    }
  }
})
