import { join } from "node:path"
import { MatchersV3, PactV3 } from "@pact-foundation/pact"
import { describe, expect, it } from "vitest"

const { eachLike, integer, like, string } = MatchersV3

function provider(): PactV3 {
  return new PactV3({
    consumer: "generic-ai-agent",
    provider: "tool-cabinet-mcp",
    dir: join(process.cwd(), "pacts"),
    logLevel: "error",
  })
}

describe("MCP HTTP consumer contracts", () => {
  it("defines a stable tools/list message envelope and tool metadata", async () => {
    const pact = provider()
    pact.addInteraction({
      states: [{ description: "tools are registered" }],
      uponReceiving: "a tools/list request",
      withRequest: {
        method: "POST",
        path: "/mcp",
        headers: { "Content-Type": "application/json" },
        body: { jsonrpc: "2.0", id: integer(1), method: "tools/list" },
      },
      willRespondWith: {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: {
          jsonrpc: "2.0",
          id: integer(1),
          result: {
            tools: eachLike({
              name: string("tool_uuid_generate"),
              inputSchema: like({ type: "object" }),
            }),
          },
        },
      },
    })
    await pact.executeTest(async (server) => {
      const response = await fetch(`${server.url}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      })
      expect(response.status).toBe(200)
      const body = (await response.json()) as { result: { tools: { name: string }[] } }
      expect(body.result.tools[0]?.name).toBe("tool_uuid_generate")
    })
  })

  it("defines the standard invalid-params error contract", async () => {
    const pact = provider()
    pact.addInteraction({
      states: [{ description: "a tool exists" }],
      uponReceiving: "an invalid tools/call request",
      withRequest: {
        method: "POST",
        path: "/mcp",
        headers: { "Content-Type": "application/json" },
        body: {
          jsonrpc: "2.0",
          id: integer(2),
          method: "tools/call",
          params: { name: "tool_uuid_generate", arguments: { count: 0 } },
        },
      },
      willRespondWith: {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: {
          jsonrpc: "2.0",
          id: integer(2),
          error: { code: integer(-32602), message: string("Invalid tool arguments") },
        },
      },
    })
    await pact.executeTest(async (server) => {
      const response = await fetch(`${server.url}/mcp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 2,
          method: "tools/call",
          params: { name: "tool_uuid_generate", arguments: { count: 0 } },
        }),
      })
      await expect(response.json()).resolves.toMatchObject({ error: { code: -32602 } })
    })
  })
})
