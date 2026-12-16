import { ApiKeyAuthenticator, requireScope } from "./auth"
import type { Authenticator } from "./auth"
import { ConsoleAuditSink, D1AuditSink, KvAuditSink, MultiAuditSink } from "./audit"
import type { AuditSink, D1Database, KvAuditNamespace } from "./audit"
import { McpError, toMcpError } from "./errors"
import { PrometheusMetrics, PROMETHEUS_CONTENT_TYPE } from "./metrics"
import { KvRateLimitStore, RateLimiter, RedisRateLimitStore } from "./rate-limit"
import type { KvRateLimitNamespace, RateLimitStore } from "./rate-limit"
import { createDefaultServer } from "./runtime"
import { TOOL_OPERATION_COUNT } from "./tools"
import { createMcpFetchHandler } from "./transports/http"
import type { McpServer } from "./server"
import type { TransportRequestContext } from "./types"

export type WorkerEnv = {
  API_KEYS_JSON?: string
  RATE_LIMIT_PER_MINUTE?: string
  MCP_ALLOWED_ORIGINS?: string
  KV_RATE_LIMIT_FAIL_CLOSED?: string
  MCP_ALLOW_ANONYMOUS?: string
  UPSTASH_REDIS_REST_URL?: string
  UPSTASH_REDIS_REST_TOKEN?: string
  KV?: KvRateLimitNamespace & KvAuditNamespace
  D1?: D1Database
}

export type ApplicationOptions = {
  server: McpServer
  authenticator: Authenticator
  metrics: PrometheusMetrics
  allowedOrigins?: readonly string[]
}

function json(value: unknown, status = 200, headers?: Headers): Response {
  const responseHeaders = new Headers(headers)
  responseHeaders.set("Content-Type", "application/json; charset=utf-8")
  responseHeaders.set("Cache-Control", "no-store")
  responseHeaders.set("X-Content-Type-Options", "nosniff")
  return new Response(JSON.stringify(value), { status, headers: responseHeaders })
}

function requestContext(request: Request): TransportRequestContext {
  return {
    headers: request.headers,
    ip: request.headers.get("cf-connecting-ip"),
    userAgent: request.headers.get("user-agent"),
  }
}

function methodNotAllowed(allow: string): Response {
  return json({ error: "Method not allowed" }, 405, new Headers({ Allow: allow }))
}

export function createApplicationHandler(
  options: ApplicationOptions,
): (request: Request) => Promise<Response> {
  const mcp = createMcpFetchHandler(options.server, { allowedOrigins: options.allowedOrigins })

  return async (request) => {
    const path = new URL(request.url).pathname.replace(/\/$/, "") || "/"
    if (path === "/mcp") return mcp(request)
    if (path === "/health") {
      if (request.method !== "GET") return methodNotAllowed("GET")
      return json({ status: "ok", toolCategories: 14, operations: TOOL_OPERATION_COUNT })
    }
    if (path === "/sse") {
      if (request.method !== "GET") return methodNotAllowed("GET")
      const body = `event: endpoint\ndata: /mcp\n\nevent: ready\ndata: ${JSON.stringify({ server: "tool-cabinet-mcp" })}\n\n`
      return new Response(body, {
        headers: {
          "Cache-Control": "no-cache, no-store",
          "Content-Type": "text/event-stream; charset=utf-8",
          "X-Accel-Buffering": "no",
        },
      })
    }
    if (path === "/metrics") {
      if (request.method !== "GET") return methodNotAllowed("GET")
      try {
        const context = await options.authenticator.authenticate(requestContext(request))
        requireScope(context, "admin")
        return new Response(options.metrics.render(), {
          headers: { "Content-Type": PROMETHEUS_CONTENT_TYPE, "Cache-Control": "no-store" },
        })
      } catch (error) {
        const converted = toMcpError(error)
        const status =
          converted.code === McpError.authentication().code
            ? 401
            : converted.code === McpError.authorization().code
              ? 403
              : 500
        return json({ error: converted.message }, status)
      }
    }
    return json({ error: "Not found" }, 404)
  }
}

function positiveInteger(value: string | undefined): number {
  if (value === undefined) return 60
  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed) || parsed < 1)
    throw new Error("RATE_LIMIT_PER_MINUTE must be positive")
  return parsed
}

function rateLimitStore(env: WorkerEnv): RateLimitStore | undefined {
  const failClosed = env.KV_RATE_LIMIT_FAIL_CLOSED !== "false"
  if (env.UPSTASH_REDIS_REST_URL && env.UPSTASH_REDIS_REST_TOKEN) {
    return new RedisRateLimitStore({
      url: env.UPSTASH_REDIS_REST_URL,
      token: env.UPSTASH_REDIS_REST_TOKEN,
      failClosed,
    })
  }
  return env.KV ? new KvRateLimitStore({ namespace: env.KV, failClosed }) : undefined
}

export function createWorkerApplication(env: WorkerEnv): (request: Request) => Promise<Response> {
  const authenticator = new ApiKeyAuthenticator(env.API_KEYS_JSON ?? "", {
    allowAnonymous: env.MCP_ALLOW_ANONYMOUS === "true",
  })
  const metrics = new PrometheusMetrics()
  const auditSinks: AuditSink[] = [new ConsoleAuditSink()]
  if (env.KV)
    auditSinks.push(new KvAuditSink({ namespace: env.KV, expirationTtl: 60 * 60 * 24 * 30 }))
  if (env.D1) auditSinks.push(new D1AuditSink({ database: env.D1 }))
  const server = createDefaultServer({
    authenticator,
    metrics,
    rateLimiter: new RateLimiter({
      limit: positiveInteger(env.RATE_LIMIT_PER_MINUTE),
      store: rateLimitStore(env),
    }),
    auditSink: new MultiAuditSink(auditSinks),
  })
  return createApplicationHandler({
    server,
    authenticator,
    metrics,
    allowedOrigins: env.MCP_ALLOWED_ORIGINS?.split(",")
      .map((origin) => origin.trim())
      .filter(Boolean) ?? ["*"],
  })
}

const applications = new WeakMap<object, (request: Request) => Promise<Response>>()

const worker = {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    let application = applications.get(env)
    if (!application) {
      application = createWorkerApplication(env)
      applications.set(env, application)
    }
    return application(request)
  },
}

export default worker
