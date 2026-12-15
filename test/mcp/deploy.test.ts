import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { afterEach, describe, expect, it, vi } from "vitest"
import { deploy } from "../../scripts/deploy-cf"

afterEach(() => vi.unstubAllEnvs())

describe("Cloudflare deployment script", () => {
  it("builds first and deploys a dry-run config without D1 when no id is supplied", () => {
    vi.stubEnv("CLOUDFLARE_KV_NAMESPACE_ID", "")
    vi.stubEnv("CLOUDFLARE_D1_DATABASE_ID", "")
    const calls: { command: string; args: readonly string[]; config?: string }[] = []
    deploy(["--dry-run"], (command, args) => {
      const configIndex = args.indexOf("--config")
      const configPath = configIndex === -1 ? undefined : args[configIndex + 1]
      calls.push({
        command,
        args: [...args],
        config: configPath ? readFileSync(configPath, "utf8") : undefined,
      })
      if (configPath)
        expect(configPath).toBe(join(process.cwd(), `.wrangler.deploy.${process.pid}.toml`))
    })
    expect(calls[0]).toMatchObject({ command: "npm", args: ["run", "build:mcp"] })
    expect(calls[1]?.command).toBe("npx")
    expect(calls[1]?.args).toContain("--dry-run")
    expect(calls[1]?.config).toContain('main = "src/mcp/transports/http.ts"')
    expect(calls[1]?.config).toContain("0".repeat(32))
    expect(calls[1]?.config).not.toContain("d1_databases")
    expect(calls[1]?.config).not.toContain("database_id")
    expect(calls[1]?.config).not.toContain('binding = "D1"')
    expect(existsSync(join(process.cwd(), `.wrangler.deploy.${process.pid}.toml`))).toBe(false)
  })

  it("injects real binding ids into temporary configuration", () => {
    vi.stubEnv("CLOUDFLARE_KV_NAMESPACE_ID", "a".repeat(32))
    vi.stubEnv("CLOUDFLARE_D1_DATABASE_ID", "b".repeat(32))
    let config = ""
    deploy([], (command, args) => {
      if (command === "npx") {
        const index = args.indexOf("--config")
        config = readFileSync(args[index + 1] ?? "", "utf8")
      }
    })
    expect(config).toContain("a".repeat(32))
    expect(config).toContain("b".repeat(32))
    expect(config).not.toContain("REPLACE_WITH")
  })

  it("fails safely before deployment for missing or malformed KV ids", () => {
    vi.stubEnv("CLOUDFLARE_KV_NAMESPACE_ID", "")
    const runner = vi.fn()
    expect(() => deploy([], runner)).toThrow("Set CLOUDFLARE_KV_NAMESPACE_ID")
    expect(runner).toHaveBeenCalledWith("npm", ["run", "build:mcp"])
    vi.stubEnv("CLOUDFLARE_KV_NAMESPACE_ID", "not-valid")
    expect(() => deploy([], runner)).toThrow("32-character hexadecimal")
  })
})
