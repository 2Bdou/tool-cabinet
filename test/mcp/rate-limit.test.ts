import { describe, expect, it, vi } from "vitest"
import {
  KvRateLimitStore,
  MemoryRateLimitStore,
  RateLimiter,
  RedisRateLimitStore,
} from "../../src/mcp/rate-limit"
import type { RateLimitStore } from "../../src/mcp/rate-limit"

describe("MemoryRateLimitStore and RateLimiter", () => {
  it("enforces the exact limit and recovers after the sliding window", async () => {
    let now = 1_000
    const store = new MemoryRateLimitStore()
    const limiter = new RateLimiter({ limit: 2, windowMs: 100, store, now: () => now })
    await expect(limiter.check("key")).resolves.toEqual({ limit: 2, remaining: 1, resetAt: 1100 })
    now = 1050
    await expect(limiter.check("key")).resolves.toEqual({ limit: 2, remaining: 0, resetAt: 1100 })
    await expect(limiter.check("key")).rejects.toMatchObject({
      code: -32005,
      data: { limit: 2, remaining: 0, resetAt: 1100, retryAfterSeconds: 1 },
    })
    now = 1101
    await expect(limiter.check("key")).resolves.toMatchObject({ remaining: 0, resetAt: 1150 })
    store.clear()
    await expect(limiter.check("key")).resolves.toMatchObject({ remaining: 1 })
  })

  it("cleans expired keys and isolates key ids and empty keys", async () => {
    let now = 0
    const store = new MemoryRateLimitStore()
    const limiter = new RateLimiter({ limit: 1, windowMs: 10, store, now: () => now })
    await limiter.check("a")
    await expect(limiter.check("b")).resolves.toMatchObject({ remaining: 0 })
    now = 60_001
    await expect(limiter.check("")).resolves.toMatchObject({ remaining: 0 })
    await expect(limiter.check("a")).resolves.toMatchObject({ remaining: 0 })
  })

  it("validates constructor options and malformed store responses", async () => {
    expect(() => new RateLimiter({ limit: 0 })).toThrow("positive")
    expect(() => new RateLimiter({ limit: 1.5 })).toThrow("positive")
    expect(() => new RateLimiter({ windowMs: 0 })).toThrow("positive")
    const invalidStores: RateLimitStore[] = [
      { increment: async () => ({ count: Number.NaN, resetAt: 1 }) },
      { increment: async () => ({ count: 1, resetAt: Infinity }) },
      { increment: async () => ({ count: -1, resetAt: 1 }) },
    ]
    for (const store of invalidStores) {
      await expect(new RateLimiter({ store }).check("x")).rejects.toMatchObject({ code: -32603 })
    }
    const custom = new RateLimiter({
      limit: 1,
      store: { increment: async () => ({ count: 1, resetAt: 2000 }) },
    })
    await expect(custom.check("x")).resolves.toEqual({ limit: 1, remaining: 0, resetAt: 2000 })
  })

  it("does not append over-limit memory hits and handles an empty zero-limit window", async () => {
    const store = new MemoryRateLimitStore()
    await store.increment("key", 100, 1000, 2)
    await store.increment("key", 100, 1001, 2)
    await expect(store.increment("key", 100, 1002, 1)).resolves.toEqual({
      count: 2,
      resetAt: 1100,
    })
    await expect(store.increment("key", 100, 1102, 2)).resolves.toEqual({
      count: 1,
      resetAt: 1202,
    })
    await expect(store.increment("empty", 100, 1000, 0)).resolves.toEqual({
      count: 1,
      resetAt: 1100,
    })
  })
})

describe("KvRateLimitStore", () => {
  it("filters stale hits and writes an expiring JSON window", async () => {
    const get = vi
      .fn<(key: string) => Promise<string | null>>()
      .mockResolvedValue(JSON.stringify([50, 950, "bad", Infinity]))
    const put = vi
      .fn<(key: string, value: string, options?: { expirationTtl?: number }) => Promise<void>>()
      .mockResolvedValue()
    const store = new KvRateLimitStore({ namespace: { get, put }, keyPrefix: "rate:" })
    await expect(store.increment("key", 100, 1000, 2)).resolves.toEqual({
      count: 2,
      resetAt: 1050,
    })
    expect(get).toHaveBeenCalledWith("rate:key")
    expect(put).toHaveBeenCalledWith("rate:key", "[950,1000]", { expirationTtl: 2 })
    get.mockResolvedValue(null)
    await expect(store.increment("new", 100, 1000, 1)).resolves.toEqual({
      count: 1,
      resetAt: 1100,
    })
    get.mockResolvedValue("{}")
    await expect(store.increment("object", 100, 1000, 1)).resolves.toMatchObject({ count: 1 })
  })

  it("does not append beyond the limit and supports fail-open or fail-closed errors", async () => {
    const put = vi.fn<(key: string, value: string) => Promise<void>>().mockResolvedValue()
    const store = new KvRateLimitStore({ namespace: { get: async () => "[950,975]", put } })
    await expect(store.increment("key", 100, 1000, 1)).resolves.toEqual({
      count: 2,
      resetAt: 1050,
    })
    expect(put).toHaveBeenCalledWith("mcp:rate-limit:key", "[950,975]", { expirationTtl: 2 })

    const broken = new KvRateLimitStore({ namespace: { get: async () => "{", put } })
    await expect(broken.increment("key", 100, 1000, 1)).rejects.toMatchObject({ code: -32603 })
    const open = new KvRateLimitStore({
      namespace: {
        get: async () => {
          throw new Error("down")
        },
        put,
      },
      failClosed: false,
    })
    await expect(open.increment("key", 100, 1000, 1)).resolves.toEqual({ count: 1, resetAt: 1100 })
  })
})

describe("RedisRateLimitStore", () => {
  it("executes the atomic Lua request and accepts numeric string results", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ result: ["2", "5000"] }), { status: 200 }))
    const store = new RedisRateLimitStore({
      url: "https://redis.example/",
      token: "token",
      keyPrefix: "r:",
      fetch: fetchMock,
    })
    await expect(store.increment("key", 1000, 4000, 2)).resolves.toEqual({
      count: 2,
      resetAt: 5000,
    })
    const [url, init] = fetchMock.mock.calls[0] ?? []
    expect(url).toBe("https://redis.example")
    expect(init?.headers).toMatchObject({
      Authorization: "Bearer token",
      "Content-Type": "application/json",
    })
    const body = JSON.parse(String(init?.body)) as unknown[]
    expect(body.slice(0, 4)).toEqual([
      "EVAL",
      expect.stringContaining("ZREMRANGEBYSCORE"),
      "1",
      "r:key",
    ])
    expect(body.slice(4, 6)).toEqual(["4000", "1000"])
    expect(body[7]).toBe("2")
  })

  it("rejects HTTP errors, Redis errors, and malformed result payloads", async () => {
    const responses = [
      new Response("down", { status: 500 }),
      new Response(JSON.stringify({ error: "bad" })),
      new Response("null"),
      new Response(JSON.stringify({ result: "bad" })),
      new Response(JSON.stringify({ result: [null, 2] })),
      new Response(JSON.stringify({ result: [1, "bad"] })),
    ]
    for (const response of responses) {
      const store = new RedisRateLimitStore({
        url: "https://redis",
        token: "t",
        fetch: async () => response,
      })
      await expect(store.increment("key", 1000, 0, 1)).rejects.toMatchObject({ code: -32603 })
    }
    const open = new RedisRateLimitStore({
      url: "https://redis",
      token: "t",
      failClosed: false,
      fetch: async () => {
        throw new Error("offline")
      },
    })
    await expect(open.increment("key", 1000, 0, 1)).resolves.toEqual({ count: 1, resetAt: 1000 })
  })
})
