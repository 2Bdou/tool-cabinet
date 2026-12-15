import { registerCapabilities } from "./capabilities"
import { McpServer } from "./server"
import { createToolRegistry } from "./tools"
import type { ServerOptions } from "./types"

export const SERVER_INFO = {
  name: "tool-cabinet-mcp",
  version: "0.1.0",
  title: "Tool Cabinet",
} as const
export const SERVER_INSTRUCTIONS =
  "Use tools:read for discovery and tools:call for execution. JWT decoding never verifies a signature; hash comparison alone does not establish publisher identity."

export type DefaultServerOptions = Partial<Omit<ServerOptions, "registry" | "serverInfo">> & {
  serverInfo?: ServerOptions["serverInfo"]
}

export function createDefaultServer(options: DefaultServerOptions = {}): McpServer {
  const registry = createToolRegistry()
  registerCapabilities(registry)
  return new McpServer({
    ...options,
    registry,
    serverInfo: options.serverInfo ?? SERVER_INFO,
    instructions: options.instructions ?? SERVER_INSTRUCTIONS,
  })
}
