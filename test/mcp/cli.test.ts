import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it, vi } from "vitest"
import { runCli } from "../../src/mcp/cli"
import type { CliDependencies } from "../../src/mcp/cli"
import type { NodeRuntime } from "../../src/mcp/node-runtime"
import type { McpServer } from "../../src/mcp/server"

const directories: string[] = []
afterEach(async () => {
  await Promise.all(
    directories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

function dependencies() {
  const runtime = { server: { name: "fake-server" } } as unknown as NodeRuntime
  const createRuntime = vi.fn<() => Promise<NodeRuntime>>().mockResolvedValue(runtime)
  const startServer = vi.fn<(server: McpServer) => Promise<void>>().mockResolvedValue()
  const output = vi.fn<(line: string) => void>()
  const deps: CliDependencies = { createRuntime, startServer, output }
  return { runtime, createRuntime, startServer, output, deps }
}

describe("CLI server entry", () => {
  it("starts STDIO with the constructed runtime", async () => {
    const { runtime, createRuntime, startServer, deps } = dependencies()
    await runCli([], deps)
    expect(createRuntime).toHaveBeenCalledOnce()
    expect(startServer).toHaveBeenCalledWith(runtime.server)
  })

  it("prints help and version without constructing a runtime", async () => {
    const { createRuntime, startServer, output, deps } = dependencies()
    await runCli(["--help"], deps)
    expect(output).toHaveBeenCalledWith(expect.stringContaining("Start the MCP server over STDIO"))
    await runCli(["--version"], deps)
    expect(output).toHaveBeenLastCalledWith("0.1.0")
    expect(createRuntime).not.toHaveBeenCalled()
    expect(startServer).not.toHaveBeenCalled()
  })

  it("rejects unknown commands and malformed key subcommands", async () => {
    const { deps } = dependencies()
    await expect(runCli(["unknown"], deps)).rejects.toThrow("Unknown command")
    await expect(runCli(["keys"], deps)).rejects.toThrow("Expected keys add")
    await expect(runCli(["keys", "revoke"], deps)).rejects.toThrow("requires an id")
    await expect(runCli(["keys", "add", "--id"], deps)).rejects.toThrow("--id requires a value")
    await expect(runCli(["keys", "add", "--scopes", "root"], deps)).rejects.toThrow(
      "Unsupported scope",
    )
  })
})

describe("CLI key management", () => {
  it("adds, lists, and revokes keys using an isolated file", async () => {
    const directory = await mkdtemp(join(tmpdir(), "tool-cabinet-cli-"))
    directories.push(directory)
    const file = join(directory, "keys.json")
    const { output, deps } = dependencies()
    await runCli(
      ["keys", "add", "--file", file, "--id", "agent", "--scopes", "tools:read,admin"],
      deps,
    )
    const added = JSON.parse(output.mock.calls[0]?.[0] ?? "{}") as {
      key: string
      id: string
      scopes: string[]
    }
    expect(added.id).toBe("agent")
    expect(added.key).toMatch(/^tcm_/)
    expect(added.scopes).toEqual(["tools:read", "admin"])

    await runCli(["keys", "list", "--file", file], deps)
    const listed = JSON.parse(output.mock.calls[1]?.[0] ?? "[]") as {
      id: string
      fingerprint: string
      key?: string
    }[]
    expect(listed).toHaveLength(1)
    expect(listed[0]).toMatchObject({ id: "agent", revokedAt: null })
    expect(listed[0]?.key).toBeUndefined()
    expect(listed[0]?.fingerprint).toMatch(/^[a-f0-9]{12}$/)

    await runCli(["keys", "revoke", "agent", "--file", file], deps)
    expect(JSON.parse(output.mock.calls[2]?.[0] ?? "{}")).toMatchObject({
      id: "agent",
      revokedAt: expect.any(String),
    })
    await runCli(["keys", "list", "--file", file, "--all"], deps)
    expect(JSON.parse(output.mock.calls[3]?.[0] ?? "[]")).toHaveLength(1)
  })
})
