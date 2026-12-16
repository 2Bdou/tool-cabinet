import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { ApiKeyManager, defaultApiKeyFile, hashApiKey } from "../../src/mcp/api-keys"
import { ApiKeyAuthenticator } from "../../src/mcp/auth"

const directories: string[] = []
afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

async function path(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), "tool-cabinet-keys-"))
  directories.push(directory)
  const file = join(directory, "nested", "keys.json")
  await mkdir(dirname(file), { recursive: true })
  return file
}

describe("ApiKeyManager", () => {
  it("adds hashed keys, authenticates them, lists metadata, and persists revocation", async () => {
    const file = await path()
    const manager = await ApiKeyManager.load(file)
    expect(manager.list()).toEqual([])
    expect(manager.storeExists).toBe(false)
    const added = await manager.add({ id: "ci", now: new Date("2026-01-01T00:00:00Z") })
    expect(added.key).toMatch(/^tcm_[A-Za-z0-9_-]{43}$/)
    expect(added.record).toMatchObject({
      id: "ci",
      scopes: ["tools:read", "tools:call"],
      revokedAt: null,
    })
    expect(added.record.keyHash).toBe(hashApiKey(added.key))
    expect(manager.storeExists).toBe(true)
    const raw = await readFile(file, "utf8")
    expect(raw).not.toContain(added.key)
    expect((await stat(file)).mode & 0o777).toBe(0o600)

    const authenticated = await new ApiKeyAuthenticator(manager.activeDefinitions()).authenticate({
      headers: new Headers({ "x-api-key": added.key }),
    })
    expect(authenticated.keyId).toBe("ci")
    const list = manager.list()
    list[0]!.scopes = []
    expect(manager.list()[0]?.scopes).toEqual(["tools:read", "tools:call"])

    const revoked = await manager.revoke("ci", new Date("2026-01-02T00:00:00Z"))
    expect(revoked.revokedAt).toBe("2026-01-02T00:00:00.000Z")
    expect(manager.activeDefinitions()).toEqual([])
    expect(manager.list(true)).toHaveLength(1)
    const reloaded = await ApiKeyManager.load(file)
    expect(reloaded.list()).toEqual([])
    await expect(reloaded.revoke("ci")).rejects.toThrow("already revoked")
    await expect(reloaded.revoke("missing")).rejects.toThrow("Unknown API key")
  })

  it("generates ids and custom scopes and rejects duplicate or invalid additions", async () => {
    const manager = await ApiKeyManager.load(await path())
    const generated = await manager.add({ scopes: ["admin", "admin"] })
    expect(generated.record.id).toMatch(/^key-[a-f0-9-]+$/)
    expect(generated.record.scopes).toEqual(["admin"])
    await expect(manager.add({ id: generated.record.id })).rejects.toThrow("already exists")
    await expect(manager.add({ id: "bad id" })).rejects.toThrow("Invalid API key id")
    await expect(manager.add({ scopes: [] })).rejects.toThrow("Invalid API key scopes")
    await expect(manager.add({ scopes: ["root" as "admin"] })).rejects.toThrow(
      "Invalid API key scopes",
    )
  })

  it("validates every persistent record and rejects duplicate ids", async () => {
    const file = await path()
    await writeFile(file, "{")
    await expect(ApiKeyManager.load(file)).rejects.toThrow("invalid JSON")
    await writeFile(file, "null")
    await expect(ApiKeyManager.load(file)).rejects.toThrow("must contain an object")
    await writeFile(file, "{}")
    await expect(ApiKeyManager.load(file)).rejects.toThrow("unsupported format")
    await writeFile(file, JSON.stringify({ version: 1, keys: [null] }))
    await expect(ApiKeyManager.load(file)).rejects.toThrow("record 0 must be an object")
    const valid = {
      id: "a",
      keyHash: "a".repeat(64),
      scopes: ["admin"],
      createdAt: "2026-01-01T00:00:00Z",
      revokedAt: null,
    }
    await writeFile(file, JSON.stringify({ version: 1, keys: [valid, valid] }))
    await expect(ApiKeyManager.load(file)).rejects.toThrow("duplicate ids")
    for (const override of [
      { id: "bad id" },
      { keyHash: "x" },
      { createdAt: "bad" },
      { revokedAt: "bad" },
      { scopes: [] },
      { scopes: ["root"] },
    ]) {
      await writeFile(file, JSON.stringify({ version: 1, keys: [{ ...valid, ...override }] }))
      await expect(ApiKeyManager.load(file)).rejects.toThrow("record 0 is invalid")
    }
    expect(defaultApiKeyFile()).toContain(join(".config", "tool-cabinet", "keys.json"))
  })
})
