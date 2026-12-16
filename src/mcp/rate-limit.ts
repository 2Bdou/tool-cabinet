import { McpError } from "./errors"
import { isRecord } from "./types"

export type RateLimitIncrement = {
  count: number
  resetAt: number
}

export interface RateLimitStore {
  increment(key: string, windowMs: number, now: number, limit: number): Promise<RateLimitIncrement>
}

export type RateLimitStatus = {
  limit: number
  remaining: number
  /** Unix epoch milliseconds at which the oldest request leaves the window. */
  resetAt: number
}

export interface RateLimitChecker {
  check(keyId: string): Promise<RateLimitStatus>
}

type MemoryEntry = {
  hits: number[]
  expiresAt: number
}

export class MemoryRateLimitStore implements RateLimitStore {
  private readonly entries = new Map<string, MemoryEntry>()
  private lastCleanup = 0

  async increment(
    key: string,
    windowMs: number,
    now: number,
    limit: number,
  ): Promise<RateLimitIncrement> {
    this.cleanup(now)

    const cutoff = now - windowMs
    const previous = this.entries.get(key)
    const hits = previous?.hits.filter((timestamp) => timestamp > cutoff) ?? []

    let count = hits.length
    if (hits.length < limit) {
      hits.push(now)
      count = hits.length
    } else if (hits.length === limit) {
      count = limit + 1
    }

    this.entries.set(key, { hits, expiresAt: now + windowMs })

    return {
      count,
      resetAt: (hits[0] ?? now) + windowMs,
    }
  }

  clear(): void {
    this.entries.clear()
    this.lastCleanup = 0
  }

  private cleanup(now: number): void {
    if (now - this.lastCleanup < 60_000) return

    for (const [key, entry] of this.entries) {
      if (entry.expiresAt <= now) this.entries.delete(key)
    }
    this.lastCleanup = now
  }
}

export type KvRateLimitNamespace = {
  get(key: string): Promise<string | null>
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>
}

export type KvRateLimitStoreOptions = {
  namespace: KvRateLimitNamespace
  keyPrefix?: string
  failClosed?: boolean
}

/** Best-effort KV sliding window; concurrent increments are not atomic. */
export class KvRateLimitStore implements RateLimitStore {
  private readonly namespace: KvRateLimitNamespace
  private readonly keyPrefix: string
  private readonly failClosed: boolean

  constructor(options: KvRateLimitStoreOptions) {
    this.namespace = options.namespace
    this.keyPrefix = options.keyPrefix ?? "mcp:rate-limit:"
    this.failClosed = options.failClosed ?? true
  }

  async increment(
    key: string,
    windowMs: number,
    now: number,
    limit: number,
  ): Promise<RateLimitIncrement> {
    try {
      const storageKey = `${this.keyPrefix}${key}`
      const raw = await this.namespace.get(storageKey)
      const parsed: unknown = raw === null ? [] : JSON.parse(raw)
      const stored: unknown[] = Array.isArray(parsed) ? parsed : []

      const cutoff = now - windowMs
      const hits = stored.filter(
        (value): value is number =>
          typeof value === "number" && Number.isFinite(value) && value > cutoff,
      )

      let count = hits.length
      if (hits.length < limit) {
        hits.push(now)
        count = hits.length
      } else if (hits.length === limit) {
        count = limit + 1
      }

      await this.namespace.put(storageKey, JSON.stringify(hits), {
        expirationTtl: Math.max(1, Math.ceil(windowMs / 1000) + 1),
      })

      return {
        count,
        resetAt: (hits[0] ?? now) + windowMs,
      }
    } catch {
      if (this.failClosed) throw McpError.internal("Rate limit store unavailable")
      return { count: 1, resetAt: now + windowMs }
    }
  }
}

export type RedisRateLimitStoreOptions = {
  url: string
  token: string
  keyPrefix?: string
  failClosed?: boolean
  fetch?: typeof globalThis.fetch
}

const REDIS_WINDOW_SCRIPT = `
local cutoff = ARGV[1] - ARGV[2]
redis.call("ZREMRANGEBYSCORE", KEYS[1], "-inf", cutoff)
local count = redis.call("ZCARD", KEYS[1])
local limit = tonumber(ARGV[4])
if count < limit then
  redis.call("ZADD", KEYS[1], ARGV[1], ARGV[3])
  count = count + 1
elseif count == limit then
  count = count + 1
end
redis.call("PEXPIRE", KEYS[1], ARGV[2])
local oldest = redis.call("ZRANGE", KEYS[1], 0, 0, "WITHSCORES")
local reset = ARGV[1] + ARGV[2]
if oldest[2] then
  reset = tonumber(oldest[2]) + ARGV[2]
end
return {count, reset}
`

/** Upstash-compatible Redis REST store using an atomic Lua sliding window. */
export class RedisRateLimitStore implements RateLimitStore {
  private readonly url: string
  private readonly token: string
  private readonly keyPrefix: string
  private readonly failClosed: boolean
  private readonly fetchImpl: typeof globalThis.fetch

  constructor(options: RedisRateLimitStoreOptions) {
    this.url = options.url.replace(/\/$/, "")
    this.token = options.token
    this.keyPrefix = options.keyPrefix ?? "mcp:rate-limit:"
    this.failClosed = options.failClosed ?? true
    this.fetchImpl = options.fetch ?? globalThis.fetch
  }

  async increment(
    key: string,
    windowMs: number,
    now: number,
    limit: number,
  ): Promise<RateLimitIncrement> {
    try {
      const response = await this.fetchImpl(this.url, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify([
          "EVAL",
          REDIS_WINDOW_SCRIPT,
          "1",
          `${this.keyPrefix}${key}`,
          String(now),
          String(windowMs),
          `${now}:${globalThis.crypto.randomUUID()}`,
          String(limit),
        ]),
      })

      if (!response.ok) throw new Error("Redis request failed")
      const payload: unknown = await response.json()
      if (!isRecord(payload) || payload.error !== undefined) {
        throw new Error("Redis request failed")
      }

      const result = payload.result
      if (!Array.isArray(result)) throw new Error("Invalid Redis response")
      const count = numericValue(result[0])
      const resetAt = numericValue(result[1])
      if (count === null || resetAt === null) {
        throw new Error("Invalid Redis response")
      }

      return { count, resetAt }
    } catch {
      if (this.failClosed) throw McpError.internal("Rate limit store unavailable")
      return { count: 1, resetAt: now + windowMs }
    }
  }
}

function numericValue(value: unknown): number | null {
  const number = typeof value === "string" ? Number(value) : value
  return typeof number === "number" && Number.isFinite(number) ? number : null
}

export type RateLimiterOptions = {
  limit?: number
  windowMs?: number
  store?: RateLimitStore
  now?: () => number
}

export class RateLimiter implements RateLimitChecker {
  private readonly limit: number
  private readonly windowMs: number
  private readonly store: RateLimitStore
  private readonly now: () => number

  constructor(options: RateLimiterOptions = {}) {
    this.limit = options.limit ?? 60
    this.windowMs = options.windowMs ?? 60_000
    this.store = options.store ?? new MemoryRateLimitStore()
    this.now = options.now ?? Date.now

    if (
      !Number.isSafeInteger(this.limit) ||
      this.limit < 1 ||
      !Number.isFinite(this.windowMs) ||
      this.windowMs < 1
    ) {
      throw new Error("Rate limit and window must be positive")
    }
  }

  async check(keyId: string): Promise<RateLimitStatus> {
    const now = this.now()
    const result = await this.store.increment(keyId || "anonymous", this.windowMs, now, this.limit)

    if (!Number.isFinite(result.count) || !Number.isFinite(result.resetAt) || result.count < 0) {
      throw McpError.internal("Invalid rate limit store response")
    }

    const status = {
      limit: this.limit,
      remaining: Math.max(0, this.limit - result.count),
      resetAt: result.resetAt,
    }

    if (result.count > this.limit) {
      throw McpError.rateLimit("Rate limit exceeded", {
        ...status,
        retryAfterSeconds: Math.max(1, Math.ceil((result.resetAt - now) / 1000)),
      })
    }

    return status
  }
}
