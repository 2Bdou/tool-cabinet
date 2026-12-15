import { hashToolParams, writeAuditSafely } from "./audit"
import type { AuditErrorReporter, AuditSink } from "./audit"
import { ApiKeyAuthenticator, requireScope } from "./auth"
import type { Authenticator } from "./auth"
import { McpError, toJsonRpcErrorResponse, toMcpError } from "./errors"
import type { RateLimitChecker } from "./rate-limit"
import type { McpMetrics } from "./metrics"
import type { McpTelemetry } from "./telemetry"
import { ToolRegistry } from "./registry"
import {
  SUPPORTED_PROTOCOL_VERSIONS,
  isJsonRpcId,
  isJsonRpcNotification,
  isJsonRpcRequest,
  isRecord,
  isSupportedProtocolVersion,
} from "./types"
import type {
  JsonRpcId,
  JsonRpcRequest,
  JsonRpcResponse,
  McpCallToolResult,
  McpInitializeResult,
  McpProtocolVersion,
  McpServerInfo,
  RequestContext,
  ServerOptions,
  TransportRequestContext,
} from "./types"

const LATEST_PROTOCOL_VERSION: McpProtocolVersion = SUPPORTED_PROTOCOL_VERSIONS[0]
const KNOWN_METHODS = new Set([
  "initialize",
  "ping",
  "tools/list",
  "tools/call",
  "resources/list",
  "resources/read",
  "prompts/list",
  "prompts/get",
  "notifications/initialized",
])

function metricMethod(method: string): string {
  return KNOWN_METHODS.has(method) ? method : "unknown"
}

export class McpServer {
  private readonly registry: ToolRegistry
  private readonly serverInfo: McpServerInfo
  private readonly authenticator: Authenticator
  private readonly rateLimiter?: RateLimitChecker
  private readonly auditSink?: AuditSink
  private readonly metrics?: McpMetrics
  private readonly telemetry?: McpTelemetry
  private readonly instructions?: string
  private readonly now: () => number
  private readonly onAuditError?: AuditErrorReporter

  constructor(options: ServerOptions) {
    this.registry = options.registry
    this.serverInfo = { ...options.serverInfo }
    this.authenticator = options.authenticator ?? new ApiKeyAuthenticator()
    this.rateLimiter = options.rateLimiter
    this.auditSink = options.auditSink
    this.metrics = options.metrics
    this.telemetry = options.telemetry
    this.instructions = options.instructions
    this.now = options.now ?? Date.now
    this.onAuditError = options.onAuditError
  }

  async handleMessage(
    message: unknown,
    context: TransportRequestContext = {},
  ): Promise<JsonRpcResponse | null> {
    const requestedMethod =
      isRecord(message) && typeof message.method === "string" ? message.method : "unknown"
    const method = metricMethod(requestedMethod)
    const operation = () => this.handleMessageInternal(message, context)
    return this.telemetry
      ? this.telemetry.trace(`mcp.${method}`, { "mcp.method": method }, operation)
      : operation()
  }

  private async handleMessageInternal(
    message: unknown,
    context: TransportRequestContext,
  ): Promise<JsonRpcResponse | null> {
    if (Array.isArray(message)) {
      return toJsonRpcErrorResponse(
        null,
        McpError.invalidRequest("Batch requests are not supported"),
      )
    }

    if (isJsonRpcNotification(message)) return null

    if (!isJsonRpcRequest(message)) {
      return toJsonRpcErrorResponse(responseId(message), McpError.invalidRequest())
    }

    try {
      const requestContext = await this.authenticator.authenticate(context)
      if (this.rateLimiter) await this.rateLimiter.check(requestContext.keyId ?? "anonymous")
      const result = await this.dispatch(message, requestContext)
      return { jsonrpc: "2.0", id: message.id, result }
    } catch (error) {
      const converted = toMcpError(error)
      this.metrics?.recordError(converted.code, metricMethod(message.method))
      if (converted.code === -32005) this.metrics?.recordRateLimited()
      return toJsonRpcErrorResponse(message.id, converted)
    }
  }

  private async dispatch(request: JsonRpcRequest, context: RequestContext): Promise<unknown> {
    switch (request.method) {
      case "initialize":
        return this.initialize(request.params)
      case "ping":
        return {}
      case "tools/list":
        requireScope(context, "tools:read")
        return { tools: this.registry.list() }
      case "tools/call":
        return this.callTool(request.params, context)
      case "resources/list":
        requireScope(context, "tools:read")
        return { resources: this.registry.listResources() }
      case "resources/read":
        requireScope(context, "tools:read")
        return this.readResource(request.params, context)
      case "prompts/list":
        requireScope(context, "tools:read")
        return { prompts: this.registry.listPrompts() }
      case "prompts/get":
        requireScope(context, "tools:read")
        return this.getPrompt(request.params, context)
      case "notifications/initialized":
        throw McpError.methodNotFound(request.method)
      default:
        throw McpError.methodNotFound(request.method)
    }
  }

  private initialize(params: unknown): McpInitializeResult {
    if (params !== undefined && !isRecord(params)) {
      throw McpError.invalidParams("Invalid initialize params")
    }

    const requested = isRecord(params) ? params.protocolVersion : undefined
    if (requested !== undefined && typeof requested !== "string") {
      throw McpError.invalidParams("Invalid protocol version")
    }

    const protocolVersion = isSupportedProtocolVersion(requested)
      ? requested
      : LATEST_PROTOCOL_VERSION

    return {
      protocolVersion,
      capabilities: {
        tools: { listChanged: false },
        resources: { listChanged: false },
        prompts: { listChanged: false },
      },
      serverInfo: { ...this.serverInfo },
      ...(this.instructions === undefined ? {} : { instructions: this.instructions }),
    }
  }

  private async callTool(params: unknown, context: RequestContext): Promise<McpCallToolResult> {
    if (!isRecord(params) || typeof params.name !== "string" || !params.name) {
      throw McpError.invalidParams("tools/call requires a tool name")
    }

    const name = params.name
    const knownTool = this.registry.get(name) !== undefined
    const args = params.arguments === undefined ? {} : params.arguments
    const started = this.now()
    const paramsHash = await hashToolParams(args)
    let success = false
    let errorCode: number | undefined

    try {
      requireScope(context, "tools:call")
      const output = await this.registry.call(name, args, context)
      const text = JSON.stringify(output)
      if (text === undefined) throw McpError.internal("Tool output is not serializable")

      const result = {
        content: [{ type: "text" as const, text }],
        structuredContent: output,
      }
      success = true
      return result
    } catch (error) {
      const converted = toMcpError(error)
      errorCode = converted.code
      throw converted
    } finally {
      const durationMs = Math.max(0, this.now() - started)
      if (knownTool) this.metrics?.recordToolCall(name, durationMs, success)
      if (this.auditSink) {
        await writeAuditSafely(
          this.auditSink,
          {
            timestamp: new Date(started).toISOString(),
            keyId: context.keyId,
            ip: context.ip,
            userAgent: context.userAgent,
            tool: name,
            paramsHash,
            durationMs,
            success,
            ...(errorCode === undefined ? {} : { errorCode }),
          },
          this.onAuditError,
        )
      }
    }
  }

  private async readResource(params: unknown, context: RequestContext): Promise<unknown> {
    if (!isRecord(params) || typeof params.uri !== "string" || !params.uri) {
      throw McpError.invalidParams("resources/read requires a URI")
    }
    return this.registry.readResource(params.uri, context)
  }

  private async getPrompt(params: unknown, context: RequestContext): Promise<unknown> {
    if (!isRecord(params) || typeof params.name !== "string" || !params.name) {
      throw McpError.invalidParams("prompts/get requires a prompt name")
    }

    const args = promptArguments(params.arguments)
    return this.registry.getPromptResult(params.name, args, context)
  }
}

function responseId(message: unknown): JsonRpcId {
  return isRecord(message) && isJsonRpcId(message.id) ? message.id : null
}

function promptArguments(value: unknown): Record<string, string> {
  if (value === undefined) return {}
  if (!isRecord(value)) throw McpError.invalidParams("Invalid prompt arguments")

  const args: Record<string, string> = {}
  for (const [name, argument] of Object.entries(value)) {
    if (typeof argument !== "string") {
      throw McpError.invalidParams("Prompt arguments must be strings")
    }
    args[name] = argument
  }
  return args
}
