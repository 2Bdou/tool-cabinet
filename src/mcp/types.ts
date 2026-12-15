import type { AuditSink } from "./audit"
import type { Authenticator } from "./auth"
import type { RateLimitChecker } from "./rate-limit"
import type { ToolRegistry } from "./registry"
import type { McpMetrics } from "./metrics"
import type { McpTelemetry } from "./telemetry"

export const SUPPORTED_PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"] as const

export type McpProtocolVersion = (typeof SUPPORTED_PROTOCOL_VERSIONS)[number]
export type AuthScope = "tools:read" | "tools:call" | "admin"
export type JsonRpcId = string | number | null

export type JsonRpcRequest = {
  jsonrpc: "2.0"
  id: JsonRpcId
  method: string
  params?: unknown
}

export type JsonRpcNotification = {
  jsonrpc: "2.0"
  method: string
  params?: unknown
}

export type JsonRpcError = {
  code: number
  message: string
  data?: unknown
}

export type JsonRpcSuccessResponse = {
  jsonrpc: "2.0"
  id: JsonRpcId
  result: unknown
}

export type JsonRpcErrorResponse = {
  jsonrpc: "2.0"
  id: JsonRpcId
  error: JsonRpcError
}

export type JsonRpcResponse = JsonRpcSuccessResponse | JsonRpcErrorResponse

export type McpServerInfo = {
  name: string
  version: string
  title?: string
}

export type McpClientInfo = {
  name: string
  version: string
  title?: string
}

export type McpInitializeParams = {
  protocolVersion: string
  capabilities: Record<string, unknown>
  clientInfo: McpClientInfo
}

export type McpInitializeResult = {
  protocolVersion: McpProtocolVersion
  capabilities: {
    tools?: { listChanged?: boolean }
    resources?: { listChanged?: boolean; subscribe?: boolean }
    prompts?: { listChanged?: boolean }
  }
  serverInfo: McpServerInfo
  instructions?: string
}

export type McpJsonSchema = Record<string, unknown>

export type McpToolAnnotations = {
  title?: string
  readOnlyHint?: boolean
  destructiveHint?: boolean
  idempotentHint?: boolean
  openWorldHint?: boolean
}

export type McpTool = {
  name: string
  title?: string
  description?: string
  inputSchema: McpJsonSchema
  outputSchema?: McpJsonSchema
  annotations?: McpToolAnnotations
}

export type McpTextContent = {
  type: "text"
  text: string
}

export type McpImageContent = {
  type: "image"
  data: string
  mimeType: string
}

export type McpAudioContent = {
  type: "audio"
  data: string
  mimeType: string
}

export type McpResourceLink = {
  type: "resource_link"
  uri: string
  name: string
  description?: string
  mimeType?: string
}

export type McpResourceTextContents = {
  uri: string
  mimeType?: string
  text: string
}

export type McpResourceBlobContents = {
  uri: string
  mimeType?: string
  blob: string
}

export type McpResourceContents = McpResourceTextContents | McpResourceBlobContents

export type McpEmbeddedResourceContent = {
  type: "resource"
  resource: McpResourceContents
}

export type McpContent =
  | McpTextContent
  | McpImageContent
  | McpAudioContent
  | McpResourceLink
  | McpEmbeddedResourceContent

export type McpCallToolResult = {
  content: McpContent[]
  structuredContent: Record<string, unknown>
  isError?: boolean
}

export type McpToolsListResult = {
  tools: McpTool[]
}

export type McpResource = {
  uri: string
  name: string
  title?: string
  description?: string
  mimeType?: string
  size?: number
}

export type McpResourcesListResult = {
  resources: McpResource[]
}

export type McpResourcesReadResult = {
  contents: McpResourceContents[]
}

export type McpPromptArgument = {
  name: string
  description?: string
  required?: boolean
}

export type McpPrompt = {
  name: string
  title?: string
  description?: string
  arguments?: McpPromptArgument[]
}

export type McpPromptMessage = {
  role: "user" | "assistant"
  content: McpContent
}

export type McpPromptsListResult = {
  prompts: McpPrompt[]
}

export type McpPromptsGetResult = {
  description?: string
  messages: McpPromptMessage[]
}

export type RequestContext = {
  keyId: string | null
  scopes: ReadonlySet<AuthScope>
  ip: string | null
  userAgent: string | null
  /** Headers exposed to handlers; x-api-key is removed during authentication. */
  headers: Headers
  anonymous: boolean
}

/** Unauthenticated connection details supplied by a transport. */
export type TransportRequestContext = {
  headers?: Headers
  ip?: string | null
  userAgent?: string | null
}

export type TransportOptions = {
  maxBodyBytes?: number
}

export type ServerOptions = {
  registry: ToolRegistry
  serverInfo: McpServerInfo
  authenticator?: Authenticator
  rateLimiter?: RateLimitChecker
  auditSink?: AuditSink
  metrics?: McpMetrics
  telemetry?: McpTelemetry
  instructions?: string
  now?: () => number
  onAuditError?: (error: unknown) => void
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function isJsonRpcId(value: unknown): value is JsonRpcId {
  return (
    value === null ||
    typeof value === "string" ||
    (typeof value === "number" && Number.isFinite(value))
  )
}

function hasValidParams(value: Record<string, unknown>): boolean {
  return (
    !("params" in value) ||
    value.params === undefined ||
    isRecord(value.params) ||
    Array.isArray(value.params)
  )
}

export function isJsonRpcRequest(value: unknown): value is JsonRpcRequest {
  return (
    isRecord(value) &&
    value.jsonrpc === "2.0" &&
    typeof value.method === "string" &&
    "id" in value &&
    isJsonRpcId(value.id) &&
    hasValidParams(value)
  )
}

export function isJsonRpcNotification(value: unknown): value is JsonRpcNotification {
  return (
    isRecord(value) &&
    value.jsonrpc === "2.0" &&
    typeof value.method === "string" &&
    !("id" in value) &&
    hasValidParams(value)
  )
}

export function isJsonRpcResponse(value: unknown): value is JsonRpcResponse {
  if (!isRecord(value) || value.jsonrpc !== "2.0" || !isJsonRpcId(value.id)) {
    return false
  }

  if ("result" in value) return !("error" in value)
  if (!("error" in value) || !isRecord(value.error)) return false

  return (
    typeof value.error.code === "number" &&
    Number.isFinite(value.error.code) &&
    typeof value.error.message === "string"
  )
}

export function isSupportedProtocolVersion(value: unknown): value is McpProtocolVersion {
  return (
    typeof value === "string" && (SUPPORTED_PROTOCOL_VERSIONS as readonly string[]).includes(value)
  )
}
