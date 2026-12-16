import { once } from "node:events"
import process, { stderr, stdin, stdout } from "node:process"
import type { Readable, Writable } from "node:stream"
import { McpError, toJsonRpcErrorResponse } from "../errors"
import type { McpServer } from "../server"
import type { JsonRpcResponse, TransportOptions } from "../types"

const DEFAULT_MAX_BODY_BYTES = 1024 * 1024
const MAX_HEADER_BYTES = 8192

type OutputFraming = "newline" | "content-length"
type Signal = "SIGINT" | "SIGTERM"

type SignalTarget = {
  once(signal: Signal, listener: () => void): unknown
  removeListener(signal: Signal, listener: () => void): unknown
}

export type StdioTransportOptions = TransportOptions & {
  /** auto mirrors each input frame; stdio/stdio+json use newline framing. */
  framing?: "auto" | OutputFraming
  /** Injectable streams make the framing parser deterministic in tests. */
  input?: Readable
  output?: Writable
  errorOutput?: Writable
  signalTarget?: SignalTarget
}

class StdioFramingError extends Error {}

async function writeFrame(
  response: JsonRpcResponse,
  framing: OutputFraming,
  output: Writable,
): Promise<void> {
  const json = JSON.stringify(response)
  const frame =
    framing === "content-length"
      ? `Content-Length: ${Buffer.byteLength(json, "utf8")}\r\n\r\n${json}`
      : `${json}\n`
  if (!output.write(frame, "utf8")) await once(output, "drain")
}

function headerEnd(buffer: Buffer): { index: number; length: number } | null {
  const windows = buffer.indexOf("\r\n\r\n")
  const unix = buffer.indexOf("\n\n")
  if (windows === -1 && unix === -1) return null
  if (windows !== -1 && (unix === -1 || windows < unix)) {
    return { index: windows, length: 4 }
  }
  return { index: unix, length: 2 }
}

function contentLength(headers: string, maxBodyBytes: number): number {
  let length: number | undefined
  for (const line of headers.split(/\r?\n/)) {
    const match = /^Content-Length:\s*(\d+)\s*$/i.exec(line)
    if (!match) continue
    if (length !== undefined || match[1] === undefined) {
      throw new StdioFramingError("Duplicate Content-Length header")
    }
    length = Number(match[1])
  }
  if (
    length === undefined ||
    !Number.isSafeInteger(length) ||
    length < 1 ||
    length > maxBodyBytes
  ) {
    throw new StdioFramingError("Invalid Content-Length header")
  }
  return length
}

function startsWithContentLength(buffer: Buffer): boolean {
  const prefix = "content-length:"
  if (buffer.length < prefix.length) return false
  return buffer.subarray(0, prefix.length).toString("ascii").toLowerCase() === prefix
}

export async function runStdioServer(
  server: McpServer,
  options: StdioTransportOptions = {},
): Promise<void> {
  const maxBodyBytes = options.maxBodyBytes ?? DEFAULT_MAX_BODY_BYTES
  if (!Number.isSafeInteger(maxBodyBytes) || maxBodyBytes < 1) {
    throw new Error("maxBodyBytes must be a positive integer")
  }
  const input = options.input ?? stdin
  const output: Writable = options.output ?? stdout
  const errorOutput: Writable = options.errorOutput ?? stderr
  const signalTarget = options.signalTarget ?? process
  const framing = options.framing ?? "auto"
  let pending = Buffer.alloc(0)
  let expectedBodyBytes: number | null = null
  let responseFraming: OutputFraming = framing === "content-length" ? "content-length" : "newline"
  let closing = false

  const processPayload = async (payload: Buffer, inputFraming: OutputFraming) => {
    responseFraming = framing === "auto" ? inputFraming : framing
    let message: unknown
    try {
      const text = new TextDecoder("utf-8", { fatal: true }).decode(payload)
      message = JSON.parse(text)
    } catch {
      await writeFrame(toJsonRpcErrorResponse(null, McpError.parse()), responseFraming, output)
      return
    }
    const response = await server.handleMessage(message, { headers: new Headers() })
    if (response) await writeFrame(response, responseFraming, output)
  }

  const shutdown = () => {
    closing = true
    input.destroy()
  }
  signalTarget.once("SIGINT", shutdown)
  signalTarget.once("SIGTERM", shutdown)

  try {
    for await (const chunk of input as AsyncIterable<Uint8Array | string>) {
      if (closing) break
      const bytes = Buffer.from(chunk)
      pending = pending.length === 0 ? bytes : Buffer.concat([pending, bytes])
      while (pending.length > 0 && !closing) {
        if (expectedBodyBytes !== null) {
          if (pending.length < expectedBodyBytes) break
          const body = pending.subarray(0, expectedBodyBytes)
          pending = pending.subarray(expectedBodyBytes)
          expectedBodyBytes = null
          await processPayload(body, "content-length")
          continue
        }
        if (pending[0] === 10) {
          pending = pending.subarray(1)
          continue
        }
        if (pending[0] === 13) {
          if (pending.length === 1) break
          if (pending[1] === 10) {
            pending = pending.subarray(2)
            continue
          }
        }
        if (startsWithContentLength(pending)) {
          responseFraming = framing === "newline" ? "newline" : "content-length"
          const end = headerEnd(pending)
          if (!end) {
            if (pending.length > MAX_HEADER_BYTES) {
              throw new StdioFramingError("Content-Length header is too large")
            }
            break
          }
          const length = contentLength(
            pending.subarray(0, end.index).toString("ascii"),
            maxBodyBytes,
          )
          pending = pending.subarray(end.index + end.length)
          expectedBodyBytes = length
          continue
        }
        const newline = pending.indexOf(10)
        if (newline === -1) {
          if (pending.length > maxBodyBytes)
            throw new StdioFramingError("Input message is too large")
          break
        }
        let line = pending.subarray(0, newline)
        pending = pending.subarray(newline + 1)
        if (line.length > 0 && line[line.length - 1] === 13)
          line = line.subarray(0, line.length - 1)
        if (line.length > maxBodyBytes) throw new StdioFramingError("Input message is too large")
        if (line.toString("utf8").trim() === "") continue
        await processPayload(line, "newline")
      }
    }
  } catch (error) {
    if (closing) return
    if (error instanceof StdioFramingError) {
      errorOutput.write("MCP stdio framing error\n", "utf8")
      if (!output.destroyed) {
        await writeFrame(
          toJsonRpcErrorResponse(null, McpError.parse("Invalid transport framing")),
          responseFraming,
          output,
        )
      }
      return
    }
    errorOutput.write("MCP stdio transport failed\n", "utf8")
    throw error
  } finally {
    signalTarget.removeListener("SIGINT", shutdown)
    signalTarget.removeListener("SIGTERM", shutdown)
  }
}

export const startStdioServer = runStdioServer
