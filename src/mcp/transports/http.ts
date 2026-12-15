import { McpError, toJsonRpcErrorResponse } from "../errors"
import type { McpServer } from "../server"
import { SUPPORTED_PROTOCOL_VERSIONS, isRecord, isSupportedProtocolVersion } from "../types"
import type {
  JsonRpcResponse,
  McpProtocolVersion,
  TransportOptions,
  TransportRequestContext,
} from "../types"

const DEFAULT_MAX_BODY_BYTES = 1024 * 1024
const LATEST_PROTOCOL_VERSION: McpProtocolVersion = SUPPORTED_PROTOCOL_VERSIONS[0]

export type McpFetchHandlerOptions = TransportOptions & {
  /** Use "*" (default) or an explicit list of allowed Origin header values. */
  allowedOrigins?: readonly string[]
  /** Override IP extraction when the hosting platform supplies a trusted address. */
  getClientIp?: (request: Request) => string | null
}

class BodyTooLargeError extends Error {}
class BodyReadError extends Error {}

function protocolVersion(request: Request): McpProtocolVersion {
  const requested = request.headers.get("mcp-protocol-version")
  return isSupportedProtocolVersion(requested) ? requested : LATEST_PROTOCOL_VERSION
}

function responseHeaders(
  request: Request,
  options: McpFetchHandlerOptions,
): { headers: Headers; originAllowed: boolean } {
  const origin = request.headers.get("origin")
  const allowedOrigins = options.allowedOrigins ?? ["*"]
  const wildcard = allowedOrigins.includes("*")
  const originAllowed = !origin || wildcard || allowedOrigins.includes(origin)
  const headers = new Headers({
    "Access-Control-Allow-Headers":
      "Accept, Content-Type, X-API-Key, MCP-Protocol-Version, Mcp-Session-Id",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Expose-Headers": "MCP-Protocol-Version",
    "Cache-Control": "no-store",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "MCP-Protocol-Version": protocolVersion(request),
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
  })

  if (origin && originAllowed) {
    headers.set("Access-Control-Allow-Origin", wildcard ? "*" : origin)
  } else if (!origin && wildcard) {
    headers.set("Access-Control-Allow-Origin", "*")
  }
  headers.set("Vary", wildcard ? "Accept" : "Accept, Origin")

  return { headers, originAllowed }
}

function jsonResponse(payload: JsonRpcResponse, status: number, headers: Headers): Response {
  headers.set("Content-Type", "application/json; charset=utf-8")
  return new Response(JSON.stringify(payload), { status, headers })
}

function errorResponse(
  id: string | number | null,
  error: unknown,
  status: number,
  headers: Headers,
): Response {
  return jsonResponse(toJsonRpcErrorResponse(id, error), status, headers)
}

function isJsonContentType(value: string): boolean {
  const mediaType = value.split(";", 1)[0]?.trim().toLowerCase()
  return (
    mediaType === "application/json" ||
    mediaType === "application/x-www-form-urlencoded" || // Compatibility with curl -d; the body is still JSON.parse'd.
    (mediaType?.startsWith("application/") === true && mediaType.endsWith("+json"))
  )
}

async function readBody(request: Request, maxBodyBytes: number): Promise<string> {
  const declaredLength = request.headers.get("content-length")
  if (declaredLength !== null) {
    const length = Number(declaredLength)
    if (Number.isFinite(length) && length > maxBodyBytes) {
      throw new BodyTooLargeError()
    }
  }

  if (!request.body) return ""

  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0

  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBodyBytes) {
        await reader.cancel().catch(() => undefined)
        throw new BodyTooLargeError()
      }
      chunks.push(value)
    }
  } catch (error) {
    if (error instanceof BodyTooLargeError) throw error
    throw new BodyReadError()
  } finally {
    reader.releaseLock()
  }

  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }

  return new TextDecoder("utf-8", { fatal: true }).decode(bytes)
}

function requestContext(
  request: Request,
  options: McpFetchHandlerOptions,
): TransportRequestContext {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",", 1)[0]?.trim()
  const ip =
    options.getClientIp?.(request) ??
    request.headers.get("cf-connecting-ip") ??
    forwarded ??
    request.headers.get("x-real-ip")

  return {
    headers: request.headers,
    ip: ip || null,
    userAgent: request.headers.get("user-agent"),
  }
}

function negotiatedResponseVersion(response: JsonRpcResponse, fallback: string): string {
  if ("result" in response && isRecord(response.result)) {
    const version = response.result.protocolVersion
    if (typeof version === "string") return version
  }
  return fallback
}

export function createMcpFetchHandler(
  server: McpServer,
  options: McpFetchHandlerOptions = {},
): (request: Request) => Promise<Response> {
  const maxBodyBytes = options.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES
  if (!Number.isSafeInteger(maxBodyBytes) || maxBodyBytes < 1) {
    throw new Error("maxBodyBytes must be a positive integer")
  }

  return async (request: Request): Promise<Response> => {
    const { headers, originAllowed } = responseHeaders(request, options)
    if (!originAllowed) {
      return errorResponse(null, McpError.invalidRequest("Origin is not allowed"), 403, headers)
    }

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers })
    }

    if (request.method !== "POST") {
      headers.set("Allow", "POST, OPTIONS")
      return errorResponse(null, McpError.invalidRequest("Only POST is supported"), 405, headers)
    }

    const contentType = request.headers.get("content-type")
    if (contentType !== null && !isJsonContentType(contentType)) {
      return errorResponse(
        null,
        McpError.invalidRequest("Content-Type must be application/json"),
        415,
        headers,
      )
    }

    let message: unknown
    try {
      const body = await readBody(request, maxBodyBytes)
      message = JSON.parse(body)
    } catch (error) {
      if (error instanceof BodyTooLargeError) {
        return errorResponse(
          null,
          McpError.invalidRequest("Request body is too large"),
          413,
          headers,
        )
      }
      if (error instanceof BodyReadError) {
        return errorResponse(
          null,
          McpError.invalidRequest("Unable to read request body"),
          400,
          headers,
        )
      }
      return errorResponse(null, McpError.parse(), 200, headers)
    }

    let response: JsonRpcResponse | null
    try {
      response = await server.handleMessage(message, requestContext(request, options))
    } catch {
      response = toJsonRpcErrorResponse(null, McpError.internal())
    }

    if (response === null) return new Response(null, { status: 202, headers })

    const version = negotiatedResponseVersion(
      response,
      headers.get("MCP-Protocol-Version") ?? LATEST_PROTOCOL_VERSION,
    )
    headers.set("MCP-Protocol-Version", version)

    const acceptsSse = request.headers
      .get("accept")
      ?.split(",")
      .some((value) => value.trim().split(";", 1)[0] === "text/event-stream")

    if (acceptsSse) {
      headers.set("Content-Type", "text/event-stream; charset=utf-8")
      headers.set("Cache-Control", "no-cache, no-store")
      const body = `event: message\ndata: ${JSON.stringify(response)}\n\n`
      return new Response(body, { status: 200, headers })
    }

    return jsonResponse(response, 200, headers)
  }
}

// Wrangler uses this module as its entry point; the fetch-handler exports remain reusable in tests.
export { default } from "../cf-handler"
