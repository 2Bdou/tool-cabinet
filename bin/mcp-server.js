#!/usr/bin/env node
import { runCli } from "../dist/mcp/cli.mjs"

try {
  await runCli()
} catch (error) {
  console.error(error instanceof Error ? error.message : "tool-cabinet-mcp failed")
  process.exitCode = 1
}
