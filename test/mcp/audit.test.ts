import { describe, expect, it, vi } from "vitest"
import {
  ConsoleAuditSink,
  D1AuditSink,
  KvAuditSink,
  MultiAuditSink,
  canonicalJson,
  hashToolParams,
  writeAuditSafely,
} from "../../src/mcp/audit"
import type { AuditEvent, D1Statement } from "../../src/mcp/audit"

const event: AuditEvent = {
  timestamp: "2026-01-01T00:00:00.000Z",
  keyId: "key",
  ip: "127.0.0.1",
  userAgent: "agent",
  tool: "tool_json_format",
  paramsHash: "a".repeat(64),
  durationMs: 12,
  success: true,
}

describe("canonical JSON and parameter hashes", () => {
  it("sorts object keys, normalizes arrays, and omits unsupported object fields", () => {
    expect(canonicalJson({ z: 1, a: [undefined, 2, Number.NaN], skip: undefined })).toBe(
      '{"a":[null,2,null],"z":1}',
    )
    expect(canonicalJson({ fn: () => 1, sym: Symbol("x") })).toBe("{}")
    expect(canonicalJson(undefined)).toBe("null")
    expect(canonicalJson(Infinity)).toBe("null")
  })

  it("rejects BigInt and circular structures but permits repeated siblings", () => {
    expect(() => canonicalJson({ value: BigInt(1) })).toThrow("BigInt")
    const circular: Record<string, unknown> = {}
    circular.self = circular
    expect(() => canonicalJson(circular)).toThrow("Circular")
    const shared = { value: 1 }
    expect(canonicalJson({ left: shared, right: shared })).toBe(
      '{"left":{"value":1},"right":{"value":1}}',
    )
  })

  it("produces deterministic SHA-256 hashes without retaining raw parameters", async () => {
    const first = await hashToolParams({ b: 2, a: 1 })
    expect(first).toMatch(/^[a-f0-9]{64}$/)
    expect(await hashToolParams({ a: 1, b: 2 })).toBe(first)
    expect(await hashToolParams({ a: 2 })).not.toBe(first)
  })
})

describe("audit sinks", () => {
  it("writes console events as one structured line", () => {
    const write = vi.fn<(line: string) => void>()
    new ConsoleAuditSink(write).write(event)
    expect(write).toHaveBeenCalledWith(JSON.stringify(event))
  })

  it("swallows sink errors, reports them, and contains reporter failures", async () => {
    const write = vi.fn<(value: AuditEvent) => Promise<void>>().mockResolvedValue()
    await writeAuditSafely({ write }, event)
    expect(write).toHaveBeenCalledWith(event)

    const failure = new Error("offline")
    const report = vi.fn<(error: unknown) => void>()
    await writeAuditSafely(
      {
        write: () => {
          throw failure
        },
      },
      event,
      report,
    )
    expect(report).toHaveBeenCalledWith(failure)
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined)
    await writeAuditSafely(
      {
        write: () => {
          throw failure
        },
      },
      event,
      () => {
        throw new Error("reporter")
      },
    )
    expect(consoleError).toHaveBeenCalledWith("MCP audit error reporter failed")
    await writeAuditSafely(
      {
        write: () => {
          throw failure
        },
      },
      event,
    )
    expect(consoleError).toHaveBeenCalledWith("MCP audit sink failed")
  })

  it("persists KV events with stable prefixes and optional expiration", async () => {
    const put = vi
      .fn<(key: string, value: string, options?: { expirationTtl?: number }) => Promise<void>>()
      .mockResolvedValue()
    await new KvAuditSink({ namespace: { put }, expirationTtl: 60 }).write(event)
    expect(put).toHaveBeenCalledWith(
      expect.stringMatching(/^mcp:audit:2026-01-01/),
      JSON.stringify(event),
      { expirationTtl: 60 },
    )
    await new KvAuditSink({
      namespace: { put },
      keyPrefix: "audit:",
      expirationTtl: undefined,
    }).write(event)
    expect(put).toHaveBeenLastCalledWith(
      expect.stringMatching(/^audit:/),
      JSON.stringify(event),
      undefined,
    )
  })

  it("binds every D1 field and validates table identifiers", async () => {
    const run = vi.fn<() => Promise<unknown>>().mockResolvedValue({ success: true })
    const bind = vi.fn<(values: unknown[]) => void>()
    const statement: D1Statement = {
      bind: (...values: unknown[]) => {
        bind(values)
        return statement
      },
      run,
    }
    const prepare = vi.fn<(sql: string) => D1Statement>().mockReturnValue(statement)
    await new D1AuditSink({ database: { prepare }, table: "audit_custom" }).write({
      ...event,
      success: false,
      errorCode: -32602,
    })
    expect(prepare).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO audit_custom"))
    expect(bind).toHaveBeenCalledWith([
      event.timestamp,
      event.keyId,
      event.ip,
      event.userAgent,
      event.tool,
      event.paramsHash,
      event.durationMs,
      0,
      -32602,
      expect.any(String),
    ])
    expect(run).toHaveBeenCalledOnce()
    await new D1AuditSink({ database: { prepare } }).write(event)
    expect(prepare).toHaveBeenLastCalledWith(expect.stringContaining("mcp_audit_events"))
    expect(() => new D1AuditSink({ database: { prepare }, table: "bad;drop" })).toThrow(
      "Invalid D1",
    )
  })

  it("fans out to all sinks even when one fails", async () => {
    const first = vi.fn<(value: AuditEvent) => void>().mockImplementation(() => {
      throw new Error("one")
    })
    const second = vi.fn<(value: AuditEvent) => void>()
    const report = vi.fn<(error: unknown) => void>()
    await new MultiAuditSink([{ write: first }, { write: second }], report).write(event)
    expect(first).toHaveBeenCalledWith(event)
    expect(second).toHaveBeenCalledWith(event)
    expect(report).toHaveBeenCalledOnce()
  })
})
