import { ApiKeyManager, defaultApiKeyFile } from "./api-keys"
import { createNodeRuntime } from "./node-runtime"
import { runStdioServer } from "./transports/stdio"
import { SERVER_INFO } from "./runtime"
import type { AuthScope } from "./types"

export type CliDependencies = {
  createRuntime: typeof createNodeRuntime
  startServer: typeof runStdioServer
  output: (line: string) => void
}

const defaults: CliDependencies = {
  createRuntime: createNodeRuntime,
  startServer: runStdioServer,
  output: (line) => console.log(line),
}

const HELP = `tool-cabinet-mcp ${SERVER_INFO.version}

Usage:
  tool-cabinet-mcp                 Start the MCP server over STDIO
  tool-cabinet-mcp keys add        Create an API key (shown once)
  tool-cabinet-mcp keys list       List active API keys
  tool-cabinet-mcp keys revoke ID  Revoke an API key

Options:
  --file PATH                     Key store (or TOOL_CABINET_KEYS_FILE)
  --id ID                         Key id for keys add
  --scopes a,b                    tools:read,tools:call,admin
  --all                           Include revoked keys in keys list
`

function option(argv: readonly string[], name: string): string | undefined {
  const index = argv.indexOf(name)
  if (index === -1) return undefined
  const value = argv[index + 1]
  if (!value || value.startsWith("--")) throw new Error(`${name} requires a value`)
  return value
}

function keyFile(argv: readonly string[]): string {
  return option(argv, "--file") ?? process.env.TOOL_CABINET_KEYS_FILE ?? defaultApiKeyFile()
}

function scopes(argv: readonly string[]): AuthScope[] | undefined {
  const raw = option(argv, "--scopes")
  if (raw === undefined) return undefined
  return raw
    .split(",")
    .filter(Boolean)
    .map((scope) => {
      if (scope !== "tools:read" && scope !== "tools:call" && scope !== "admin") {
        throw new Error(`Unsupported scope: ${scope}`)
      }
      return scope
    })
}

async function keysCommand(argv: readonly string[], output: (line: string) => void): Promise<void> {
  const command = argv[1]
  const manager = await ApiKeyManager.load(keyFile(argv))
  if (command === "add") {
    const result = await manager.add({ id: option(argv, "--id"), scopes: scopes(argv) })
    output(
      JSON.stringify({
        id: result.record.id,
        key: result.key,
        scopes: result.record.scopes,
        warning: "Store this key securely; it cannot be recovered.",
      }),
    )
    return
  }
  if (command === "list") {
    output(
      JSON.stringify(
        manager.list(argv.includes("--all")).map((record) => ({
          id: record.id,
          scopes: record.scopes,
          createdAt: record.createdAt,
          revokedAt: record.revokedAt,
          fingerprint: record.keyHash.slice(0, 12),
        })),
        null,
        2,
      ),
    )
    return
  }
  if (command === "revoke") {
    const id = argv[2]
    if (!id || id.startsWith("--")) throw new Error("keys revoke requires an id")
    const record = await manager.revoke(id)
    output(JSON.stringify({ id: record.id, revokedAt: record.revokedAt }))
    return
  }
  throw new Error("Expected keys add, keys list, or keys revoke")
}

export async function runCli(
  argv: readonly string[] = process.argv.slice(2),
  dependencies: CliDependencies = defaults,
): Promise<void> {
  if (argv.includes("--help") || argv[0] === "help") {
    dependencies.output(HELP)
    return
  }
  if (argv.includes("--version")) {
    dependencies.output(SERVER_INFO.version)
    return
  }
  if (argv[0] === "keys") {
    await keysCommand(argv, dependencies.output)
    return
  }
  if (argv.length > 0) throw new Error(`Unknown command: ${argv[0]}`)
  const runtime = await dependencies.createRuntime()
  await dependencies.startServer(runtime.server)
}
