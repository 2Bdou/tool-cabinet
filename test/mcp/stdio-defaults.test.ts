import { describe, expect, it, vi } from "vitest"
import { createDefaultServer } from "../../src/mcp/runtime"
import { runStdioServer } from "../../src/mcp/transports/stdio"

const state = vi.hoisted(() => ({ output: "", errors: "", added: 0, removed: 0 }))

vi.mock("node:process", async () => {
  const { Readable, Writable } = await import("node:stream")
  const collector = (target: "output" | "errors") =>
    new Writable({
      write(chunk: Buffer, _encoding: BufferEncoding, callback: () => void) {
        state[target] += chunk.toString()
        callback()
      },
    })
  const ping = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" })
  return {
    default: {
      once: () => {
        state.added += 1
      },
      removeListener: () => {
        state.removed += 1
      },
    },
    stdin: Readable.from([`${ping}\n`]),
    stdout: collector("output"),
    stderr: collector("errors"),
  }
})

describe("STDIO default process adapters", () => {
  it("uses the process input, output, error, and signal defaults", async () => {
    await runStdioServer(createDefaultServer())
    expect(state.output).toBe('{"jsonrpc":"2.0","id":1,"result":{}}\n')
    expect(state.errors).toBe("")
    expect(state.added).toBe(2)
    expect(state.removed).toBe(2)
  })
})
