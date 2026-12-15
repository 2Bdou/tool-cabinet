import { describe, expect, it } from "vitest"
import { createToolRegistry } from "../../../src/mcp/tools"
import { createContext } from "./test-context"

const registry = createToolRegistry()
const context = createContext()

describe("tool_hash_compute", () => {
  it("computes exact MD5 and SHA-256 digests", async () => {
    await expect(
      registry.call("tool_hash_compute", { input: "hello", algorithm: "md5" }, context),
    ).resolves.toEqual({ hash: "5d41402abc4b2a76b9719d911017c592" })
    await expect(
      registry.call("tool_hash_compute", { input: "hello", algorithm: "sha256" }, context),
    ).resolves.toEqual({
      hash: "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824",
    })
  })

  it("handles empty input and all remaining SHA algorithms", async () => {
    const expected: Record<string, number> = { sha1: 40, sha256: 64, sha384: 96, sha512: 128 }
    for (const [algorithm, length] of Object.entries(expected)) {
      const result = await registry.call("tool_hash_compute", { input: "", algorithm }, context)
      expect(result.hash).toMatch(new RegExp(`^[0-9a-f]{${length}}$`))
    }
    await expect(
      registry.call("tool_hash_compute", { input: "", algorithm: "sha1" }, context),
    ).resolves.toEqual({ hash: "da39a3ee5e6b4b0d3255bfef95601890afd80709" })
  })

  it("rejects unsupported algorithms and omitted input", async () => {
    await expect(
      registry.call("tool_hash_compute", { input: "x", algorithm: "crc32" }, context),
    ).rejects.toMatchObject({ code: -32602 })
    await expect(
      registry.call("tool_hash_compute", { algorithm: "sha256" }, context),
    ).rejects.toMatchObject({ code: -32602 })
  })
})
