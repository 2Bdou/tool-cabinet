export type AuditEvent = {
  timestamp: string
  keyId: string | null
  ip: string | null
  userAgent: string | null
  tool: string
  paramsHash: string
  durationMs: number
  success: boolean
  errorCode?: number
}

export interface AuditSink {
  write(event: AuditEvent): void | Promise<void>
}

export type AuditErrorReporter = (error: unknown) => void

function canonicalize(value: unknown, ancestors: Set<object>): unknown {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return value
  }

  if (typeof value === "number") return Number.isFinite(value) ? value : null
  if (typeof value === "bigint") {
    throw new Error("BigInt values cannot be represented in canonical JSON")
  }
  if (
    typeof value === "undefined" ||
    typeof value === "function" ||
    typeof value === "symbol"
  ) {
    return undefined
  }
  if (typeof value !== "object") return undefined
  if (ancestors.has(value)) throw new Error("Circular values cannot be hashed")

  ancestors.add(value)
  try {
    if (Array.isArray(value)) {
      return value.map((entry) => canonicalize(entry, ancestors) ?? null)
    }

    const result: Record<string, unknown> = {}
    for (const key of Object.keys(value).sort()) {
      const entry = canonicalize((value as Record<string, unknown>)[key], ancestors)
      if (entry !== undefined) result[key] = entry
    }
    return result
  } finally {
    ancestors.delete(value)
  }
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(canonicalize(value, new Set())) ?? "null"
}

export async function hashToolParams(params: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(canonicalJson(params))
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes)
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("")
}

function defaultErrorReporter(): void {
  console.error("MCP audit sink failed")
}

export async function writeAuditSafely(
  sink: AuditSink,
  event: AuditEvent,
  onError: AuditErrorReporter = defaultErrorReporter,
): Promise<void> {
  try {
    await sink.write(event)
  } catch (error) {
    try {
      onError(error)
    } catch {
      console.error("MCP audit error reporter failed")
    }
  }
}

export class ConsoleAuditSink implements AuditSink {
  private readonly writeLine: (line: string) => void

  constructor(writeLine: (line: string) => void = (line) => console.error(line)) {
    this.writeLine = writeLine
  }

  write(event: AuditEvent): void {
    this.writeLine(JSON.stringify(event))
  }
}

export type KvAuditNamespace = {
  put(
    key: string,
    value: string,
    options?: { expirationTtl?: number },
  ): Promise<void>
}

export type KvAuditSinkOptions = {
  namespace: KvAuditNamespace
  keyPrefix?: string
  expirationTtl?: number
}

export class KvAuditSink implements AuditSink {
  private readonly namespace: KvAuditNamespace
  private readonly keyPrefix: string
  private readonly expirationTtl?: number

  constructor(options: KvAuditSinkOptions) {
    this.namespace = options.namespace
    this.keyPrefix = options.keyPrefix ?? "mcp:audit:"
    this.expirationTtl = options.expirationTtl
  }

  async write(event: AuditEvent): Promise<void> {
    const key = `${this.keyPrefix}${event.timestamp}:${globalThis.crypto.randomUUID()}`
    const options =
      this.expirationTtl === undefined
        ? undefined
        : { expirationTtl: this.expirationTtl }
    await this.namespace.put(key, JSON.stringify(event), options)
  }
}

export type D1Statement = {
  bind(...values: unknown[]): D1Statement
  run(): Promise<unknown>
}

export type D1Database = {
  prepare(sql: string): D1Statement
}

export type D1AuditSinkOptions = {
  database: D1Database
  table?: string
}

export class D1AuditSink implements AuditSink {
  private readonly database: D1Database
  private readonly table: string

  constructor(options: D1AuditSinkOptions) {
    const table = options.table ?? "mcp_audit_events"
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(table)) {
      throw new Error("Invalid D1 audit table name")
    }
    this.database = options.database
    this.table = table
  }

  async write(event: AuditEvent): Promise<void> {
    await this.database
      .prepare(
        `INSERT INTO ${this.table} ` +
          "(timestamp, key_id, ip, user_agent, tool, params_hash, " +
          "duration_ms, success, error_code, event_json) " +
          "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      )
      .bind(
        event.timestamp,
        event.keyId,
        event.ip,
        event.userAgent,
        event.tool,
        event.paramsHash,
        event.durationMs,
        event.success ? 1 : 0,
        event.errorCode ?? null,
        JSON.stringify(event),
      )
      .run()
  }
}

export class MultiAuditSink implements AuditSink {
  private readonly sinks: readonly AuditSink[]
  private readonly onError: AuditErrorReporter

  constructor(
    sinks: readonly AuditSink[],
    onError: AuditErrorReporter = defaultErrorReporter,
  ) {
    this.sinks = [...sinks]
    this.onError = onError
  }

  async write(event: AuditEvent): Promise<void> {
    for (const sink of this.sinks) {
      await writeAuditSafely(sink, event, this.onError)
    }
  }
}
