import { EventEmitter } from "node:events"
import { Readable, Writable } from "node:stream"
import { describe, expect, it } from "vitest"
import { createDefaultServer } from "../../src/mcp/runtime"
import { runStdioServer } from "../../src/mcp/transports/stdio"
import type { StdioTransportOptions } from "../../src/mcp/transports/stdio"

function collector(backpressure = false) {
  let text = ""
  const stream = new Writable({
    highWaterMark: backpressure ? 1 : undefined,
    write(chunk: Buffer, _encoding: BufferEncoding, callback: (error?: Error | null) => void) {
      if (backpressure)
        setImmediate(() => {
          text += chunk.toString()
          callback()
        })
      else {
        text += chunk.toString()
        callback()
      }
    },
  })
  return { stream, text: () => text }
}

async function run(
  chunks: readonly (string | Buffer | Uint8Array)[],
  options: StdioTransportOptions = {},
) {
  const output = collector()
  const errors = collector()
  const signals = new EventEmitter()
  await runStdioServer(createDefaultServer(), {
    input: Readable.from(chunks),
    output: output.stream,
    errorOutput: errors.stream,
    signalTarget: signals,
    ...options,
  })
  return { output: output.text(), errors: errors.text(), signals }
}

const ping = JSON.stringify({ jsonrpc: "2.0", id: 1, method: "ping" })

describe("STDIO newline framing", () => {
  it("handles split UTF-8, blank lines, CRLF, notifications, and multiple messages", async () => {
    const notification = JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })
    const result = await run([
      "\n\r\n",
      Buffer.from(ping.slice(0, 5)),
      Buffer.from(`${ping.slice(5)}\r\n${notification}\n`),
      Buffer.from(`${ping}\n`),
    ])
    expect(result.output).toBe('{"jsonrpc":"2.0","id":1,"result":{}}\n'.repeat(2))
    expect(result.errors).toBe("")
    expect(result.signals.listenerCount("SIGINT")).toBe(0)
    expect(result.signals.listenerCount("SIGTERM")).toBe(0)
  })

  it("returns parse errors for malformed JSON and invalid UTF-8", async () => {
    const malformed = await run(["not-json\n", Buffer.from([0xff, 10])])
    expect(JSON.parse(malformed.output.split("\n")[0] ?? "{}")).toMatchObject({
      error: { code: -32700 },
    })
    expect(JSON.parse(malformed.output.split("\n")[1] ?? "{}")).toMatchObject({
      error: { code: -32700 },
    })
  })

  it("supports forced response framing and real writable backpressure", async () => {
    const output = collector(true)
    const signals = new EventEmitter()
    await runStdioServer(createDefaultServer(), {
      input: Readable.from([`${ping}\n`]),
      output: output.stream,
      signalTarget: signals,
      framing: "content-length",
    })
    expect(output.text()).toContain("Content-Length:")
    expect(output.text()).toContain('"result":{}')

    const newline = await run([`Content-Length: ${Buffer.byteLength(ping)}\r\n\r\n${ping}`], {
      framing: "newline",
    })
    expect(newline.output).toBe('{"jsonrpc":"2.0","id":1,"result":{}}\n')
  })
})

describe("STDIO Content-Length framing", () => {
  it("parses Windows and Unix header endings and split bodies", async () => {
    const windows = `Content-Length: ${Buffer.byteLength(ping)}\r\nX-Test: yes\r\n\r\n`
    const result = await run([windows, ping.slice(0, 3), ping.slice(3)])
    expect(result.output).toMatch(/^Content-Length: \d+\r\n\r\n/)
    expect(result.output).toContain('{"jsonrpc":"2.0","id":1,"result":{}}')
    const unix = await run([`content-length: ${Buffer.byteLength(ping)}\n\n${ping}`])
    expect(unix.output).toContain("Content-Length:")
    expect(unix.output).toContain('"id":1')
  })

  it("rejects duplicate, absent, zero, negative, and oversized length headers", async () => {
    const inputs = [
      "Content-Length: 1\r\nContent-Length: 2\r\n\r\n{}",
      "Content-Length: nope\r\n\r\n{}",
      "Content-Length:\r\n\r\n{}",
      "Content-Length: 0\r\n\r\n",
      "Content-Length: -1\r\n\r\n{}",
      "Content-Length: 100\r\n\r\n{}",
    ]
    for (const input of inputs) {
      const result = await run([input], { maxBodyBytes: 50 })
      expect(result.errors).toContain("framing error")
      expect(result.output).toContain('"code":-32700')
      expect(result.output).toContain("Invalid transport framing")
    }
  })

  it("rejects over-limit headers and newline messages", async () => {
    const header = await run([`Content-Length: ${"x".repeat(8200)}`])
    expect(header.errors).toContain("framing error")
    const unterminated = await run(["12345"], { maxBodyBytes: 4 })
    expect(unterminated.output).toContain("Invalid transport framing")
    const terminated = await run(["12345\n"], { maxBodyBytes: 4 })
    expect(terminated.output).toContain("Invalid transport framing")
  })
})

describe("STDIO lifecycle", () => {
  it("validates maxBodyBytes", async () => {
    await expect(runStdioServer(createDefaultServer(), { maxBodyBytes: 0 })).rejects.toThrow(
      "positive integer",
    )
    await expect(runStdioServer(createDefaultServer(), { maxBodyBytes: 1.5 })).rejects.toThrow(
      "positive integer",
    )
  })

  it("shuts down on signals and removes listeners", async () => {
    const signals = new EventEmitter()
    const input = new Readable({ read() {} })
    const output = collector()
    const running = runStdioServer(createDefaultServer(), {
      input,
      output: output.stream,
      signalTarget: signals,
    })
    expect(signals.listenerCount("SIGINT")).toBe(1)
    signals.emit("SIGINT")
    await running
    expect(signals.listenerCount("SIGINT")).toBe(0)
    expect(output.text()).toBe("")
  })

  it("suppresses protocol output after a framing error if output is destroyed", async () => {
    const output = collector()
    const errors = collector()
    output.stream.destroy()
    await runStdioServer(createDefaultServer(), {
      input: Readable.from(["Content-Length: 0\r\n\r\n"]),
      output: output.stream,
      errorOutput: errors.stream,
      signalTarget: new EventEmitter(),
    })
    expect(output.text()).toBe("")
    expect(errors.text()).toContain("framing error")
  })

  it("logs and rethrows unexpected input stream failures", async () => {
    const input = new Readable({
      read() {
        this.destroy(new Error("stream failed"))
      },
    })
    const errors = collector()
    await expect(
      runStdioServer(createDefaultServer(), {
        input,
        output: collector().stream,
        errorOutput: errors.stream,
        signalTarget: new EventEmitter(),
      }),
    ).rejects.toThrow("stream failed")
    expect(errors.text()).toContain("transport failed")
  })
})
