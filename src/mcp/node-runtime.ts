import { ApiKeyManager, defaultApiKeyFile } from "./api-keys"
import { ApiKeyAuthenticator } from "./auth"
import { ConsoleAuditSink } from "./audit"
import { PrometheusMetrics } from "./metrics"
import { OpenTelemetryTelemetry } from "./telemetry"
import { RateLimiter } from "./rate-limit"
import { createDefaultServer } from "./runtime"
import type { McpServer } from "./server"

export type NodeRuntime = {
  server: McpServer
  authenticator: ApiKeyAuthenticator
  metrics: PrometheusMetrics
}

function positiveInteger(value: string | undefined, fallback: number): number {
  if (value === undefined) return fallback
  const parsed = Number(value)
  if (!Number.isSafeInteger(parsed) || parsed < 1)
    throw new Error("MCP_RATE_LIMIT must be a positive integer")
  return parsed
}

export async function createNodeRuntime(
  env: Record<string, string | undefined> = process.env,
): Promise<NodeRuntime> {
  let authenticator: ApiKeyAuthenticator
  if (env.API_KEYS_JSON?.trim()) {
    authenticator = ApiKeyAuthenticator.fromEnv({ API_KEYS_JSON: env.API_KEYS_JSON })
  } else {
    const manager = await ApiKeyManager.load(env.TOOL_CABINET_KEYS_FILE ?? defaultApiKeyFile())
    authenticator = new ApiKeyAuthenticator(manager.activeDefinitions(), {
      allowAnonymous: !manager.storeExists,
    })
  }

  const metrics = new PrometheusMetrics()
  const server = createDefaultServer({
    authenticator,
    metrics,
    rateLimiter: new RateLimiter({ limit: positiveInteger(env.MCP_RATE_LIMIT, 60) }),
    auditSink: env.MCP_AUDIT_LOG === "false" ? undefined : new ConsoleAuditSink(),
    telemetry: new OpenTelemetryTelemetry(),
    onAuditError: () => undefined,
  })
  return { server, authenticator, metrics }
}
