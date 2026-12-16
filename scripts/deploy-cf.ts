import { spawnSync } from "node:child_process"
import { readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { pathToFileURL } from "node:url"

export type CommandRunner = (command: string, args: readonly string[]) => void

const run: CommandRunner = (command, args) => {
  const result = spawnSync(command, [...args], { stdio: "inherit", env: process.env })
  if (result.error) throw result.error
  if (result.status !== 0)
    throw new Error(`${command} exited with status ${result.status ?? "unknown"}`)
}

export function deploy(
  argv: readonly string[] = process.argv.slice(2),
  runner: CommandRunner = run,
): void {
  runner("npm", ["run", "build:mcp"])
  const dryRun = argv.includes("--dry-run")
  const configuredKvId = process.env.CLOUDFLARE_KV_NAMESPACE_ID?.trim()
  const kvId = configuredKvId || (dryRun ? "0".repeat(32) : undefined)
  if (!kvId) throw new Error("Set CLOUDFLARE_KV_NAMESPACE_ID before deploying")
  if (!/^[a-f0-9]{32}$/.test(kvId)) {
    throw new Error("CLOUDFLARE_KV_NAMESPACE_ID must be a 32-character hexadecimal id")
  }

  let config = readFileSync(join(process.cwd(), "wrangler.toml"), "utf8").replaceAll(
    "REPLACE_WITH_KV_NAMESPACE_ID",
    kvId,
  )
  const d1Id = process.env.CLOUDFLARE_D1_DATABASE_ID
  if (d1Id) {
    config = config.replaceAll("REPLACE_WITH_D1_DATABASE_ID", d1Id)
  } else {
    const output: string[] = []
    let removingD1 = false
    for (const line of config.split("\n")) {
      if (line.trimStart().startsWith("d1_databases")) {
        removingD1 = true
        continue
      }
      if (removingD1) {
        if (line.trim() === "]") removingD1 = false
        continue
      }
      output.push(line)
    }
    config = output.join("\n")
  }

  const temporaryConfig = join(process.cwd(), `.wrangler.deploy.${process.pid}.toml`)
  writeFileSync(temporaryConfig, config, { mode: 0o600 })
  try {
    runner("npx", ["wrangler", "deploy", "--config", temporaryConfig, ...argv])
  } finally {
    rmSync(temporaryConfig, { force: true })
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    deploy()
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Cloudflare deployment failed")
    process.exitCode = 1
  }
}
