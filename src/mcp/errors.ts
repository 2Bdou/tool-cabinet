import type { JsonRpcError, JsonRpcErrorResponse, JsonRpcId } from "./types"

export const McpErrorCode = {
  Parse: -32700,
  InvalidRequest: -32600,
  MethodNotFound: -32601,
  InvalidParams: -32602,
  Internal: -32603,
  Authentication: -32001,
  Authorization: -32003,
  RateLimit: -32005,
} as const

export type McpErrorCodeValue = (typeof McpErrorCode)[keyof typeof McpErrorCode]

export type ErrorConversionOptions = {
  /** Development only. Stack traces are never included in protocol responses. */
  exposeInternalErrors?: boolean
}

export class McpError extends Error {
  readonly code: number
  readonly data?: unknown

  constructor(code: number, message: string, data?: unknown) {
    super(message)
    this.name = "McpError"
    this.code = code
    this.data = data
  }

  toJSON(): JsonRpcError {
    return {
      code: this.code,
      message: this.message,
      ...(this.data === undefined ? {} : { data: this.data }),
    }
  }

  static parse(message = "Parse error"): McpError {
    return new McpError(McpErrorCode.Parse, message)
  }

  static invalidRequest(message = "Invalid request", data?: unknown): McpError {
    return new McpError(McpErrorCode.InvalidRequest, message, data)
  }

  static methodNotFound(method?: string): McpError {
    return new McpError(
      McpErrorCode.MethodNotFound,
      method === undefined ? "Method not found" : `Method not found: ${method}`,
    )
  }

  static invalidParams(message = "Invalid params", data?: unknown): McpError {
    return new McpError(McpErrorCode.InvalidParams, message, data)
  }

  static internal(message = "Internal server error", data?: unknown): McpError {
    return new McpError(McpErrorCode.Internal, message, data)
  }

  static authentication(message = "Authentication required"): McpError {
    return new McpError(McpErrorCode.Authentication, message)
  }

  static authorization(message = "Insufficient scope"): McpError {
    return new McpError(McpErrorCode.Authorization, message)
  }

  static rateLimit(message = "Rate limit exceeded", data?: unknown): McpError {
    return new McpError(McpErrorCode.RateLimit, message, data)
  }
}

export function toMcpError(
  error: unknown,
  options: ErrorConversionOptions = {},
): McpError {
  if (error instanceof McpError) return error

  if (options.exposeInternalErrors && error instanceof Error && error.message) {
    return McpError.internal(`Internal server error: ${error.message}`)
  }

  return McpError.internal()
}

export function toJsonRpcErrorResponse(
  id: JsonRpcId,
  error: unknown,
  options: ErrorConversionOptions = {},
): JsonRpcErrorResponse {
  return {
    jsonrpc: "2.0",
    id,
    error: toMcpError(error, options).toJSON(),
  }
}
