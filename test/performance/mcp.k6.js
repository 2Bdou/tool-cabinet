import http from "k6/http"
import { check } from "k6"

export const options = {
  vus: 100,
  duration: "15s",
  thresholds: {
    http_req_duration: ["p(99)<200"],
    checks: ["rate==1"],
    http_req_failed: ["rate==0"],
  },
}

const headers = {
  "Content-Type": "application/json",
  ...(typeof __ENV.MCP_API_KEY === "string" && __ENV.MCP_API_KEY
    ? { "X-API-Key": __ENV.MCP_API_KEY }
    : {}),
}

export default function apiLoadTest() {
  const response = http.post(
    __ENV.MCP_URL || "http://127.0.0.1:8787/mcp",
    JSON.stringify({
      jsonrpc: "2.0",
      id: __ITER,
      method: "tools/call",
      params: { name: "tool_uuid_generate", arguments: { count: 2 } },
    }),
    { headers },
  )
  check(response, {
    "HTTP 200": (entry) => entry.status === 200,
    "two UUIDs and no protocol error": (entry) => {
      try {
        const body = entry.json()
        return !body.error && body.result.structuredContent.uuids.length === 2
      } catch {
        return false
      }
    },
  })
}
