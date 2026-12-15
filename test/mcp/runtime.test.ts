import { describe, expect, it } from "vitest"
import { SERVER_INFO, SERVER_INSTRUCTIONS, createDefaultServer } from "../../src/mcp/runtime"

describe("default server runtime", () => {
  it("uses standard metadata and instructions", async () => {
    const response = await createDefaultServer().handleMessage({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
    })
    expect(response).toMatchObject({
      result: { serverInfo: SERVER_INFO, instructions: SERVER_INSTRUCTIONS },
    })
  })

  it("accepts custom metadata and instructions without replacing the registry", async () => {
    const server = createDefaultServer({
      serverInfo: { name: "custom", version: "2.0.0" },
      instructions: "custom instructions",
    })
    const initialized = await server.handleMessage({ jsonrpc: "2.0", id: 1, method: "initialize" })
    expect(initialized).toMatchObject({
      result: {
        serverInfo: { name: "custom", version: "2.0.0" },
        instructions: "custom instructions",
      },
    })
    const list = await server.handleMessage({ jsonrpc: "2.0", id: 2, method: "tools/list" })
    expect(list).toMatchObject({ result: { tools: expect.any(Array) } })
  })
})
