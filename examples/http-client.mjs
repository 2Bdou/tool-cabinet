const endpoint = process.env.MCP_URL ?? "http://127.0.0.1:8787/mcp"
const headers = {
  "Content-Type": "application/json",
  ...(process.env.MCP_API_KEY ? { "X-API-Key": process.env.MCP_API_KEY } : {}),
}

const response = await fetch(endpoint, {
  method: "POST",
  headers,
  body: JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name: "tool_uuid_generate", arguments: { count: 2 } },
  }),
})
const body = await response.json()
if (!response.ok || body.error) throw new Error(JSON.stringify(body.error ?? body))
console.log(JSON.stringify(body.result.structuredContent, null, 2))
