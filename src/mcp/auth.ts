import { McpError } from "./errors"
import type { AuthScope, RequestContext, TransportRequestContext } from "./types"

const ALL_SCOPES: readonly AuthScope[] = ["tools:read", "tools:call", "admin"]

/**
 * API_KEYS_JSON accepts only a JSON array of { id, key, scopes } entries.
 * scopes contains "tools:read", "tools:call", and/or "admin".
 * Record/object-map forms are intentionally unsupported so configuration is unambiguous.
 */
export type ApiKeyDefinition = {
  id: string
  key: string
  scopes: readonly AuthScope[]
}

/** Persistent key records contain only a SHA-256 hash, never the plaintext secret. */
export type HashedApiKeyDefinition = {
  id: string
  keyHash: string
  scopes: readonly AuthScope[]
}

type AnyApiKeyDefinition = ApiKeyDefinition | HashedApiKeyDefinition

export interface Authenticator {
  authenticate(context?: TransportRequestContext): Promise<RequestContext>
}

function readScope(value: unknown): AuthScope {
  if (value === "tools:read" || value === "tools:call" || value === "admin") {
    return value
  }
  throw new Error("API_KEYS_JSON contains an unsupported scope")
}

function normalizeDefinitions(value: unknown): ApiKeyDefinition[] {
  if (!Array.isArray(value)) {
    throw new Error(
      "API_KEYS_JSON must be an array of {id,key,scopes}; Record form is not supported",
    )
  }

  const ids = new Set<string>()
  const keys = new Set<string>()

  return value.map((entry, index) => {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      throw new Error(`API_KEYS_JSON entry ${index} must be an object`)
    }

    const candidate = entry as Record<string, unknown>
    if (
      typeof candidate.id !== "string" ||
      !candidate.id.trim() ||
      typeof candidate.key !== "string" ||
      !candidate.key ||
      candidate.key.trim() !== candidate.key ||
      !Array.isArray(candidate.scopes) ||
      candidate.scopes.length === 0
    ) {
      throw new Error(`API_KEYS_JSON entry ${index} is invalid`)
    }

    if (ids.has(candidate.id) || keys.has(candidate.key)) {
      throw new Error("API_KEYS_JSON contains a duplicate id or key")
    }

    ids.add(candidate.id)
    keys.add(candidate.key)

    return {
      id: candidate.id,
      key: candidate.key,
      scopes: candidate.scopes.map(readScope),
    }
  })
}

function normalizeHashedDefinitions(value: readonly AnyApiKeyDefinition[]): AnyApiKeyDefinition[] {
  const ids = new Set<string>()
  const secrets = new Set<string>()
  return value.map((entry, index) => {
    const secret = "key" in entry ? entry.key : entry.keyHash
    if ("key" in entry) normalizeDefinitions([entry])
    else if (
      !/^[a-f0-9]{64}$/.test(entry.keyHash) ||
      !entry.id.trim() ||
      entry.scopes.length === 0
    ) {
      throw new Error(`API key record ${index} is invalid`)
    }
    if (ids.has(entry.id) || secrets.has(secret)) {
      throw new Error("API key records contain a duplicate id or secret")
    }
    ids.add(entry.id)
    secrets.add(secret)
    if ("key" in entry) return { id: entry.id, key: entry.key, scopes: entry.scopes.map(readScope) }
    return { id: entry.id, keyHash: entry.keyHash, scopes: entry.scopes.map(readScope) }
  })
}

function hashFromHex(value: string): Uint8Array {
  const bytes = new Uint8Array(value.length / 2)
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16)
  }
  return bytes
}

export function parseApiKeysJson(value: string | undefined): ApiKeyDefinition[] {
  if (value === undefined || value.trim() === "") return []

  let parsed: unknown
  try {
    parsed = JSON.parse(value)
  } catch {
    throw new Error("API_KEYS_JSON must contain valid JSON")
  }

  return normalizeDefinitions(parsed)
}

async function sha256(value: string): Promise<Uint8Array> {
  const input = new TextEncoder().encode(value)
  const digest = await globalThis.crypto.subtle.digest("SHA-256", input)
  return new Uint8Array(digest)
}

export function constantTimeEqual(left: Uint8Array, right: Uint8Array): boolean {
  let difference = left.length ^ right.length
  const length = Math.max(left.length, right.length)

  for (let index = 0; index < length; index += 1) {
    difference |= (left[index] ?? 0) ^ (right[index] ?? 0)
  }

  return difference === 0
}

export function requireScope(context: RequestContext, scope: AuthScope): void {
  if (!context.scopes.has(scope)) {
    throw McpError.authorization(`Insufficient scope: ${scope} is required`)
  }
}

export class ApiKeyAuthenticator implements Authenticator {
  private readonly definitions: AnyApiKeyDefinition[]
  private readonly allowAnonymous: boolean

  constructor(
    keys: readonly AnyApiKeyDefinition[] | string = [],
    options: { allowAnonymous?: boolean } = {},
  ) {
    this.definitions =
      typeof keys === "string" ? parseApiKeysJson(keys) : normalizeHashedDefinitions(keys)
    this.allowAnonymous = options.allowAnonymous ?? true
  }

  static fromEnv(env: { API_KEYS_JSON?: string | undefined }): ApiKeyAuthenticator {
    return new ApiKeyAuthenticator(parseApiKeysJson(env.API_KEYS_JSON))
  }

  async authenticate(context: TransportRequestContext = {}): Promise<RequestContext> {
    const sourceHeaders = context.headers ?? new Headers()
    const headers = new Headers(sourceHeaders)
    const presentedKey = headers.get("x-api-key")?.trim() || null
    headers.delete("x-api-key")

    if (this.definitions.length === 0 && this.allowAnonymous) {
      return {
        keyId: null,
        scopes: new Set(ALL_SCOPES),
        ip: context.ip ?? null,
        userAgent: context.userAgent ?? sourceHeaders.get("user-agent"),
        headers,
        anonymous: true,
      }
    }

    if (!presentedKey) throw McpError.authentication()

    const presentedHash = await sha256(presentedKey)
    let matched: AnyApiKeyDefinition | undefined

    for (const definition of this.definitions) {
      const expectedHash =
        "key" in definition ? await sha256(definition.key) : hashFromHex(definition.keyHash)
      if (constantTimeEqual(presentedHash, expectedHash)) matched = definition
    }

    if (!matched) throw McpError.authentication("Invalid API key")

    return {
      keyId: matched.id,
      scopes: new Set(matched.scopes),
      ip: context.ip ?? null,
      userAgent: context.userAgent ?? sourceHeaders.get("user-agent"),
      headers,
      anonymous: false,
    }
  }
}
