import { build } from "esbuild"
import { Miniflare } from "miniflare"
import { afterAll, beforeAll, describe, expect, it } from "vitest"

let miniflare: Miniflare

beforeAll(async () => {
  const output = await build({
    entryPoints: ["src/mcp/transports/http.ts"],
    bundle: true,
    write: false,
    format: "esm",
    platform: "neutral",
    target: "es2022",
  })
  const script = output.outputFiles[0]?.text
  if (!script) throw new Error("Worker bundle was not generated")
  miniflare = new Miniflare({
    modules: true,
    script,
    compatibilityDate: "2026-08-06",
    kvNamespaces: ["KV"],
    bindings: {
      RATE_LIMIT_PER_MINUTE: "20",
      MCP_AUDIT_LOG: "false",
      MCP_ALLOW_ANONYMOUS: "true",
    },
  })
})

afterAll(async () => miniflare.dispose())

describe("Cloudflare Workers runtime", () => {
  it("executes a tool and exposes worker metrics", async () => {
    const response = await miniflare.dispatchFetch("http://worker/mcp", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "tool_hash_compute",
          arguments: { input: "hello", algorithm: "sha256" },
        },
      }),
    })
    expect(response.status).toBe(200)
    await expect(response.json()).resolves.toMatchObject({
      result: {
        structuredContent: {
          hash: "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824",
        },
      },
    })
    const metrics = await miniflare.dispatchFetch("http://worker/metrics")
    expect(await metrics.text()).toContain('tool="tool_hash_compute"')
  })

  it("persists audit records in the Workers KV emulator", async () => {
    await miniflare.dispatchFetch("http://worker/mcp", {
      method: "POST",
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 2,
        method: "tools/call",
        params: {
          name: "tool_json_format",
          arguments: { input: "{}", action: "validate" },
        },
      }),
    })
    const kv = (await miniflare.getKVNamespace("KV")) as unknown as {
      list(): Promise<{ keys: { name: string }[] }>
    }
    const keys = await kv.list()
    expect(keys.keys.some((key) => key.name.startsWith("mcp:audit:"))).toBe(true)
  })
})
