import { createHash, randomBytes, randomUUID } from "node:crypto"
import { mkdir, readFile, rename, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { homedir } from "node:os"
import type { AuthScope } from "./types"
import type { HashedApiKeyDefinition } from "./auth"

export type ApiKeyRecord = HashedApiKeyDefinition & {
  createdAt: string
  revokedAt: string | null
}

export type ApiKeyFile = {
  version: 1
  keys: ApiKeyRecord[]
}

export type AddApiKeyOptions = {
  id?: string
  scopes?: readonly AuthScope[]
  now?: Date
}

const VALID_SCOPES = new Set<AuthScope>(["tools:read", "tools:call", "admin"])

export function defaultApiKeyFile(): string {
  return join(homedir(), ".config", "tool-cabinet", "keys.json")
}

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key, "utf8").digest("hex")
}

function validateRecord(value: unknown, index: number): ApiKeyRecord {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`API key record ${index} must be an object`)
  }
  const record = value as Record<string, unknown>
  if (
    typeof record.id !== "string" ||
    !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(record.id) ||
    typeof record.keyHash !== "string" ||
    !/^[a-f0-9]{64}$/.test(record.keyHash) ||
    typeof record.createdAt !== "string" ||
    !Number.isFinite(Date.parse(record.createdAt)) ||
    !(
      record.revokedAt === null ||
      (typeof record.revokedAt === "string" && Number.isFinite(Date.parse(record.revokedAt)))
    ) ||
    !Array.isArray(record.scopes) ||
    record.scopes.length === 0 ||
    !record.scopes.every(
      (scope): scope is AuthScope =>
        typeof scope === "string" && VALID_SCOPES.has(scope as AuthScope),
    )
  ) {
    throw new Error(`API key record ${index} is invalid`)
  }
  return {
    id: record.id,
    keyHash: record.keyHash,
    scopes: [...new Set(record.scopes)],
    createdAt: record.createdAt,
    revokedAt: record.revokedAt as string | null,
  }
}

function parseFile(raw: string): ApiKeyFile {
  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    throw new Error("API key file contains invalid JSON")
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("API key file must contain an object")
  }
  const candidate = value as Record<string, unknown>
  if (candidate.version !== 1 || !Array.isArray(candidate.keys)) {
    throw new Error("API key file has an unsupported format")
  }
  const keys = candidate.keys.map(validateRecord)
  if (new Set(keys.map((key) => key.id)).size !== keys.length)
    throw new Error("API key file contains duplicate ids")
  return { version: 1, keys }
}

export class ApiKeyManager {
  private data: ApiKeyFile

  private constructor(
    readonly filePath: string,
    data: ApiKeyFile,
    private exists: boolean,
  ) {
    this.data = data
  }

  get storeExists(): boolean {
    return this.exists
  }

  static async load(filePath = defaultApiKeyFile()): Promise<ApiKeyManager> {
    let raw: string
    try {
      raw = await readFile(filePath, "utf8")
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT")
        return new ApiKeyManager(filePath, { version: 1, keys: [] }, false)
      throw error
    }
    return new ApiKeyManager(filePath, parseFile(raw), true)
  }

  list(includeRevoked = false): ApiKeyRecord[] {
    return this.data.keys
      .filter((key) => includeRevoked || key.revokedAt === null)
      .map((key) => ({ ...key, scopes: [...key.scopes] }))
  }

  activeDefinitions(): HashedApiKeyDefinition[] {
    return this.list().map(({ id, keyHash, scopes }) => ({ id, keyHash, scopes }))
  }

  async add(options: AddApiKeyOptions = {}): Promise<{ key: string; record: ApiKeyRecord }> {
    const id = options.id ?? `key-${randomUUID().slice(0, 8)}`
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(id)) throw new Error("Invalid API key id")
    if (this.data.keys.some((record) => record.id === id))
      throw new Error(`API key id already exists: ${id}`)
    const scopes: AuthScope[] = [
      ...new Set<AuthScope>(options.scopes ?? ["tools:read", "tools:call"]),
    ]
    if (scopes.length === 0 || !scopes.every((scope) => VALID_SCOPES.has(scope)))
      throw new Error("Invalid API key scopes")

    const key = `tcm_${randomBytes(32).toString("base64url")}`
    const record: ApiKeyRecord = {
      id,
      keyHash: hashApiKey(key),
      scopes,
      createdAt: (options.now ?? new Date()).toISOString(),
      revokedAt: null,
    }
    this.data.keys.push(record)
    await this.persist()
    return { key, record: { ...record, scopes: [...record.scopes] } }
  }

  async revoke(id: string, now = new Date()): Promise<ApiKeyRecord> {
    const record = this.data.keys.find((candidate) => candidate.id === id)
    if (!record) throw new Error(`Unknown API key id: ${id}`)
    if (record.revokedAt !== null) throw new Error(`API key is already revoked: ${id}`)
    record.revokedAt = now.toISOString()
    await this.persist()
    return { ...record, scopes: [...record.scopes] }
  }

  private async persist(): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true, mode: 0o700 })
    const temporary = `${this.filePath}.${process.pid}.tmp`
    await writeFile(temporary, `${JSON.stringify(this.data, null, 2)}\n`, { mode: 0o600 })
    await rename(temporary, this.filePath)
    this.exists = true
  }
}
