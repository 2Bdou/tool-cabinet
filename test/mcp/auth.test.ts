import { createHash } from "node:crypto"
import { describe, expect, it } from "vitest"
import {
  ApiKeyAuthenticator,
  constantTimeEqual,
  parseApiKeysJson,
  requireScope,
} from "../../src/mcp/auth"
import { createContext } from "./tools/test-context"

const definition = { id: "reader", key: "read-secret", scopes: ["tools:read"] as const }

describe("API key configuration", () => {
  it("parses undefined, empty, and valid configurations", () => {
    expect(parseApiKeysJson(undefined)).toEqual([])
    expect(parseApiKeysJson(" ")).toEqual([])
    expect(parseApiKeysJson(JSON.stringify([definition]))).toEqual([definition])
    expect(
      ApiKeyAuthenticator.fromEnv({ API_KEYS_JSON: JSON.stringify([definition]) }),
    ).toBeInstanceOf(ApiKeyAuthenticator)
  })

  it("rejects malformed JSON, object maps, invalid entries, duplicates, and unknown scopes", () => {
    expect(() => parseApiKeysJson("{")).toThrow("valid JSON")
    expect(() => parseApiKeysJson("{}")).toThrow("must be an array")
    expect(() => parseApiKeysJson("null")).toThrow("must be an array")
    const invalid = [
      null,
      [],
      { id: "", key: "x", scopes: ["admin"] },
      { id: "a", key: " x", scopes: ["admin"] },
      { id: "a", key: "x", scopes: [] },
      { id: "a", key: "x", scopes: "admin" },
    ]
    for (const entry of invalid)
      expect(() => parseApiKeysJson(JSON.stringify([entry]))).toThrow(/entry 0/)
    expect(() => parseApiKeysJson(JSON.stringify([definition, definition]))).toThrow("duplicate")
    expect(() =>
      parseApiKeysJson(
        JSON.stringify([definition, { ...definition, id: "other", key: definition.key }]),
      ),
    ).toThrow("duplicate")
    expect(() => parseApiKeysJson(JSON.stringify([{ ...definition, scopes: ["root"] }]))).toThrow(
      "unsupported scope",
    )
  })
})

describe("ApiKeyAuthenticator", () => {
  it("allows anonymous full access only when no keys are configured", async () => {
    const context = await new ApiKeyAuthenticator().authenticate({
      headers: new Headers({ "x-api-key": "ignored", "user-agent": "agent" }),
      ip: "10.0.0.1",
    })
    expect(context).toMatchObject({
      keyId: null,
      anonymous: true,
      ip: "10.0.0.1",
      userAgent: "agent",
    })
    expect([...context.scopes].sort()).toEqual(["admin", "tools:call", "tools:read"])
    expect(context.headers.has("x-api-key")).toBe(false)
    expect(() => requireScope(context, "admin")).not.toThrow()
  })

  it("requires a key and rejects missing or incorrect secrets", async () => {
    const auth = new ApiKeyAuthenticator([definition])
    await expect(auth.authenticate()).rejects.toMatchObject({
      code: -32001,
      message: "Authentication required",
    })
    await expect(
      auth.authenticate({ headers: new Headers({ "x-api-key": "wrong" }) }),
    ).rejects.toMatchObject({ code: -32001, message: "Invalid API key" })
  })

  it("authenticates raw and hashed keys and enforces exact scopes", async () => {
    const raw = await new ApiKeyAuthenticator([definition]).authenticate({
      headers: new Headers({ "x-api-key": " read-secret ", "user-agent": "raw-agent" }),
    })
    expect(raw).toMatchObject({
      keyId: "reader",
      anonymous: false,
      ip: null,
      userAgent: "raw-agent",
    })
    expect(raw.headers.has("x-api-key")).toBe(false)
    expect(() => requireScope(raw, "tools:read")).not.toThrow()
    expect(() => requireScope(raw, "tools:call")).toThrow("tools:call")
    await Promise.resolve()
      .then(() => requireScope(raw, "admin"))
      .catch((error: unknown) => {
        expect(error).toMatchObject({ code: -32003 })
      })

    const keyHash = createHash("sha256").update("stored-secret").digest("hex")
    const auth = new ApiKeyAuthenticator([{ id: "stored", keyHash, scopes: ["admin"] }])
    const stored = await auth.authenticate({
      headers: new Headers({ "x-api-key": "stored-secret" }),
    })
    expect(stored.keyId).toBe("stored")
    expect([...stored.scopes]).toEqual(["admin"])
    await expect(
      auth.authenticate({ headers: new Headers({ "x-api-key": "bad" }) }),
    ).rejects.toMatchObject({ code: -32001 })
  })

  it("rejects invalid hashed definitions and duplicate ids", () => {
    expect(() => new ApiKeyAuthenticator([definition, definition])).toThrow("duplicate")
    expect(
      () =>
        new ApiKeyAuthenticator([
          { id: "shared", keyHash: "c".repeat(64), scopes: ["admin"] },
          { id: "shared", keyHash: "d".repeat(64), scopes: ["admin"] },
        ]),
    ).toThrow("duplicate")
    expect(() => new ApiKeyAuthenticator([{ id: "x", keyHash: "bad", scopes: ["admin"] }])).toThrow(
      "invalid",
    )
    expect(
      () => new ApiKeyAuthenticator([{ id: "", keyHash: "a".repeat(64), scopes: ["admin"] }]),
    ).toThrow("invalid")
    expect(
      () => new ApiKeyAuthenticator([{ id: "x", keyHash: "a".repeat(64), scopes: [] }]),
    ).toThrow("invalid")
    expect(
      () =>
        new ApiKeyAuthenticator([
          { id: "x", keyHash: "a".repeat(64), scopes: ["admin"] },
          { id: "x", keyHash: "b".repeat(64), scopes: ["admin"] },
        ]),
    ).toThrow("duplicate")
    expect(
      () =>
        new ApiKeyAuthenticator([{ id: "x", keyHash: "a".repeat(64), scopes: ["bad" as "admin"] }]),
    ).toThrow("unsupported")
  })

  it("can explicitly disable anonymous access with an empty key set", async () => {
    const auth = new ApiKeyAuthenticator([], { allowAnonymous: false })
    await expect(auth.authenticate()).rejects.toMatchObject({
      code: -32001,
      message: "Authentication required",
    })
    await expect(
      auth.authenticate({ headers: new Headers({ "x-api-key": "any" }) }),
    ).rejects.toMatchObject({ code: -32001, message: "Invalid API key" })
  })

  it("uses constant-time equality semantics for matching and unequal lengths", () => {
    expect(constantTimeEqual(Uint8Array.of(1, 2), Uint8Array.of(1, 2))).toBe(true)
    expect(constantTimeEqual(Uint8Array.of(1, 2), Uint8Array.of(1, 3))).toBe(false)
    expect(constantTimeEqual(Uint8Array.of(1), Uint8Array.of(1, 0))).toBe(false)
    expect(constantTimeEqual(Uint8Array.of(1, 0), Uint8Array.of(1))).toBe(false)
  })
})

describe("request scope checks", () => {
  it("produces an authorization error rather than an authentication error", async () => {
    const context = createContext({ scopes: new Set(["tools:read"]) })
    await expect(
      Promise.resolve().then(() => requireScope(context, "tools:call")),
    ).rejects.toMatchObject({
      code: -32003,
      message: "Insufficient scope: tools:call is required",
    })
  })
})
