import type { RequestContext } from "../../../src/mcp/types"

export function createContext(overrides: Partial<RequestContext> = {}): RequestContext {
  return {
    keyId: "test-key",
    scopes: new Set(["tools:read", "tools:call"]),
    ip: "127.0.0.1",
    userAgent: "vitest",
    headers: new Headers(),
    anonymous: false,
    ...overrides,
  }
}
