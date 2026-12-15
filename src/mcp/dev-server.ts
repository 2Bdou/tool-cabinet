import { createServer } from "node:http"
import type { IncomingMessage, Server, ServerResponse } from "node:http"
import { Readable } from "node:stream"
import { pathToFileURL } from "node:url"
import { createApplicationHandler } from "./cf-handler"
import { createNodeRuntime } from "./node-runtime"

function headers(request: IncomingMessage): Headers {
  const result = new Headers()
  for (const [name, value] of Object.entries(request.headers)) {
    if (Array.isArray(value)) value.forEach((entry) => result.append(name, entry))
    else if (value !== undefined) result.set(name, value)
  }
  return result
}

async function respond(response: Response, target: ServerResponse): Promise<void> {
  target.statusCode = response.status
  response.headers.forEach((value, name) => target.setHeader(name, value))
  if (response.body === null) {
    target.end()
    return
  }
  target.end(Buffer.from(await response.arrayBuffer()))
}

export async function startDevServer(port = Number(process.env.PORT ?? 8787)): Promise<Server> {
  const runtime = await createNodeRuntime()
  const application = createApplicationHandler({
    server: runtime.server,
    authenticator: runtime.authenticator,
    metrics: runtime.metrics,
    allowedOrigins: [],
  })
  const server = createServer(async (incoming, outgoing) => {
    try {
      const method = incoming.method ?? "GET"
      const url = new URL(incoming.url ?? "/", `http://${incoming.headers.host ?? "localhost"}`)
      const init: RequestInit & { duplex?: "half" } = { method, headers: headers(incoming) }
      if (method !== "GET" && method !== "HEAD") {
        init.body = Readable.toWeb(incoming) as ReadableStream<Uint8Array>
        init.duplex = "half"
      }
      await respond(await application(new Request(url, init)), outgoing)
    } catch {
      if (!outgoing.headersSent) outgoing.writeHead(500, { "Content-Type": "application/json" })
      outgoing.end(JSON.stringify({ error: "Internal server error" }))
    }
  })
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject)
    server.listen(port, "0.0.0.0", () => {
      server.removeListener("error", reject)
      resolve()
    })
  })
  const address = server.address()
  const actualPort = typeof address === "object" && address ? address.port : port
  console.error(`MCP HTTP server listening on http://127.0.0.1:${actualPort}/mcp`)
  return server
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startDevServer().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Unable to start MCP HTTP server")
    process.exitCode = 1
  })
}
