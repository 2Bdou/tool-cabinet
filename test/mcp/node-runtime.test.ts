import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { ApiKeyManager } from "../../src/mcp/api-keys"
import { createNodeRuntime } from "../../src/mcp/node-runtime"

const directories: string[] = []
afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

async function file(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "tool-cabinet-runtime-"))
  directories.push(directory)
  return join(directory, "keys.json")
}

describe("createNodeRuntime", () => {
  it("supports anonymous local mode with audit disabled", async () => {
    const runtime = await createNodeRuntime({
      TOOL_CABINET_KEYS_FILE: await file(),
      MCP_AUDIT_LOG: "false",
      MCP_RATE_LIMIT: "5",
    })
    const response = await runtime.server.handleMessage({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/list",
    })
    expect(response).toMatchObject({ id: 1, result: { tools: expect.any(Array) } })
    expect(runtime.metrics.render()).toContain("mcp_tools_calls_total")
  })

  it("prefers API_KEYS_JSON over the persistent key file", async () => {
    const runtime = await createNodeRuntime({
      TOOL_CABINET_KEYS_FILE: await file(),
      MCP_AUDIT_LOG: "false",
      API_KEYS_JSON: JSON.stringify([{ id: "env", key: "secret", scopes: ["tools:read"] }]),
    })
    const response = await runtime.server.handleMessage(
      { jsonrpc: "2.0", id: 1, method: "tools/list" },
      { headers: new Headers({ "x-api-key": "secret" }) },
    )
    expect(response).toMatchObject({ id: 1, result: { tools: expect.any(Array) } })
    await expect(runtime.authenticator.authenticate()).rejects.toMatchObject({ code: -32001 })
  })

  it("loads active hashed keys from disk and ignores revoked keys", async () => {
    const path = await file()
    const manager = await ApiKeyManager.load(path)
    const active = await manager.add({ id: "active" })
    const revoked = await manager.add({ id: "revoked" })
    await manager.revoke("revoked")
    const runtime = await createNodeRuntime({
      TOOL_CABINET_KEYS_FILE: path,
      MCP_AUDIT_LOG: "false",
    })
    expect(
      (
        await runtime.authenticator.authenticate({
          headers: new Headers({ "x-api-key": active.key }),
        })
      ).keyId,
    ).toBe("active")
    await expect(
      runtime.authenticator.authenticate({ headers: new Headers({ "x-api-key": revoked.key }) }),
    ).rejects.toMatchObject({ code: -32001 })
  })

  it("never falls back to anonymous access after every stored key is revoked", async () => {
    const path = await file()
    const manager = await ApiKeyManager.load(path)
    const revoked = await manager.add({ id: "only" })
    await manager.revoke("only")
    const runtime = await createNodeRuntime({
      TOOL_CABINET_KEYS_FILE: path,
      MCP_AUDIT_LOG: "false",
    })
    await expect(runtime.authenticator.authenticate()).rejects.toMatchObject({ code: -32001 })
    await expect(
      runtime.authenticator.authenticate({ headers: new Headers({ "x-api-key": revoked.key }) }),
    ).rejects.toMatchObject({ code: -32001, message: "Invalid API key" })
  })

  it("validates rate limit environment values", async () => {
    for (const MCP_RATE_LIMIT of ["0", "-1", "1.5", "bad"]) {
      await expect(
        createNodeRuntime({
          TOOL_CABINET_KEYS_FILE: await file(),
          MCP_AUDIT_LOG: "false",
          MCP_RATE_LIMIT,
        }),
      ).rejects.toThrow("MCP_RATE_LIMIT")
    }
  })
})
