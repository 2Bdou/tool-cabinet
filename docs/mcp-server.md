# Tool Cabinet MCP Server

Tool Cabinet 将现有 14 类纯前端工具暴露为标准 MCP 服务。Base64、URL 和 HTML 均拆分为编码/解码两个操作，因此 `tools/list` 返回 **17 个操作**，而不是 14 个名称。所有业务计算复用 `src/lib/*.ts`，MCP 层只负责校验、协议、安全和传输。

## 1. 要求与安装

- Node.js 20.9 或更高版本（推荐 22/26）。
- STDIO 模式不需要网络或 Cloudflare 账户。
- HTTP 开发服务默认监听 `0.0.0.0:8787`。

```bash
npm install
npm run build:mcp
node bin/mcp-server.js --help
```

作为包使用：

```bash
npx -y tool-cabinet-mcp
```

`initialize` 支持 `2025-06-18`、`2025-03-26`、`2024-11-05`。未识别版本回退到最新版本。通知返回空结果；STDIO 同时接受换行 JSON 与 `Content-Length` 帧。HTTP 支持普通 JSON 响应以及通过 `Accept: text/event-stream` 协商的单条 SSE 响应。

## 2. 客户端配置

复制 `mcp.json.example`，或使用 `examples/` 下的 Claude Desktop、Cursor、VS Code 配置。核心配置为：

```json
{
  "mcpServers": {
    "tool-cabinet": {
      "command": "npx",
      "args": ["-y", "tool-cabinet-mcp"]
    }
  }
}
```

如果客户端在保存配置前已启动，保存后需要完全重启客户端。先执行 `npx -y tool-cabinet-mcp --version` 排除包下载问题。

## 3. API Key 与 Scope

未配置任何 Key 时，本地 STDIO/HTTP 默认允许匿名访问，便于开发。只要 `API_KEYS_JSON` 或本地 Key 文件中存在有效 Key，所有 MCP 请求就必须提供 `X-API-Key`。生产环境必须配置 Key，并通过 HTTPS 暴露服务。

Scope：

| Scope        | 权限                          |
| ------------ | ----------------------------- |
| `tools:read` | 工具列表、Schema 资源、Prompt |
| `tools:call` | 执行工具                      |
| `admin`      | `/metrics` 和管理权限         |

`admin` 不隐式包含读写权限，按最小权限原则分别授予。

### 本地 Key 管理

```bash
npx tool-cabinet-mcp keys add --id my-agent --scopes tools:read,tools:call
npx tool-cabinet-mcp keys list
npx tool-cabinet-mcp keys revoke my-agent
```

Key 只在 `add` 时显示一次。默认文件为 `~/.config/tool-cabinet/keys.json`，可用 `--file` 或 `TOOL_CABINET_KEYS_FILE` 修改。文件只保存 SHA-256 哈希、Scope、创建/吊销时间，写入权限为 `0600`；原始 Key 不会落盘。

也可直接注入环境变量：

```bash
export API_KEYS_JSON='[{"id":"agent","key":"replace-with-a-long-random-secret","scopes":["tools:read","tools:call"]}]'
```

不要把真实值写入仓库、命令历史、客户端日志或截图。HTTP 请求示例：

```bash
curl -X POST http://127.0.0.1:8787/mcp \
  -H 'Content-Type: application/json' \
  -H 'X-API-Key: replace-with-a-long-random-secret' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
```

## 4. STDIO 与本地 HTTP

STDIO：

```bash
echo '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | node bin/mcp-server.js
```

审计写往 `stderr`，不会污染 `stdout` 的 JSON-RPC 流。`MCP_AUDIT_LOG=false` 可关闭本地控制台审计。`MCP_RATE_LIMIT=60` 设置每 Key 每分钟请求数。

HTTP：

```bash
npm run dev:mcp
curl http://127.0.0.1:8787/health
curl -X POST http://127.0.0.1:8787/mcp \
  -H 'Content-Type: application/json' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"tool_uuid_generate","arguments":{"count":2}}}'
```

兼容验收命令中 `curl -d` 的默认表单 Content-Type，但正文仍必须是合法 JSON。`/sse` 是旧客户端的端点发现流；新客户端应使用 `/mcp` 的 Streamable HTTP 协商。

## 5. Resource 与 Prompt

- `tool-cabinet://tools/list`：完整工具元数据。
- `tool-cabinet://tools/{slug}/schema`：输入/输出 JSON Schema。`slug` 为工具名去掉 `tool_`，例如 `uuid_generate`。
- `tool-cabinet:generate-password`：密码长度、字符集和秘密处理建议。
- `tool-cabinet:verify-hash`：哈希完整性校验和信任边界。
- `tool-cabinet:debug-jwt`：JWT 过期、权限声明与签名验证提醒。

JWT 工具只解码，不验证签名。`valid` 仅表示 `exp` 未过期，绝不表示令牌可信。MD5/SHA-1 仅用于兼容既有数据，不应用于安全签名。

## 6. Cloudflare Workers

`wrangler.toml` 的 Worker 入口为 `src/mcp/transports/http.ts`，声明 KV、可选 D1 和非秘密环境变量。准备资源：

```bash
npx wrangler login
npx wrangler kv namespace create tool-cabinet-mcp
# 可选：npx wrangler d1 create tool-cabinet-mcp
# 可选：npx wrangler d1 migrations apply tool-cabinet-mcp --remote
```

设置部署脚本环境变量：

```bash
export CLOUDFLARE_KV_NAMESPACE_ID='<32 位 KV ID>'
export CLOUDFLARE_D1_DATABASE_ID='<可选 D1 ID>'
npx wrangler secret put API_KEYS_JSON
npm run deploy:cf
```

脚本先构建 CLI，再生成包含资源 ID 的临时 Wrangler 配置，并在结束后删除。未提供 D1 ID 时移除可选 D1 绑定。可先运行 `npm run deploy:cf -- --dry-run` 验证打包，不执行云端发布。

Workers 路由：

| 路由           | 用途                            |
| -------------- | ------------------------------- |
| `POST /mcp`    | JSON-RPC / Streamable HTTP      |
| `GET /sse`     | 旧客户端 SSE 发现               |
| `GET /health`  | 无敏感信息健康检查              |
| `GET /metrics` | 需要 `admin` 的 Prometheus 指标 |

限流优先使用 Upstash Redis 原子 Lua 窗口；设置 `UPSTASH_REDIS_REST_URL` 与 `UPSTASH_REDIS_REST_TOKEN`。否则使用 KV 的尽力而为滑动窗口（并发自增非原子）。两者失败默认关闭请求；`KV_RATE_LIMIT_FAIL_CLOSED=false` 仅适合可接受可用性优先的环境。审计同时支持控制台、KV（30 天 TTL）和可选 D1。

## 7. 可观测性

`/metrics` 输出：

- `mcp_tools_calls_total{tool,status}`；
- `mcp_tools_duration_ms` histogram（含 bucket/sum/count）；
- `mcp_errors_total{code,method}`；
- `mcp_rate_limited_total`。

Worker 内存指标按 isolate 聚合，不是全局精确值。需要全局指标时应在网关或外部 Prometheus 收集层汇总。`OpenTelemetryTelemetry` 使用与 `@opentelemetry/api` 兼容的结构化 Tracer 接口，由部署方显式注入 `trace.getTracer("tool-cabinet-mcp")` 的返回值；未注入时为 no-op，不强制增加运行时依赖。

## 8. 测试与性能

```bash
npm run typecheck
npm run lint
npm run test:coverage
npm run test:integration
npm run test:contract
npm run test:e2e
# 另开终端运行 npm run dev:mcp 后：
npm run test:performance
```

Vitest 覆盖工具、协议、安全和存储；Miniflare 运行真实 Worker 包；Pact 固定消息契约；Playwright 驱动真实 CLI 完成发现与全部 17 个操作；k6 默认 100 并发、15 秒，门槛为 P99 < 200ms、检查率 100%、HTTP 错误率 0。可用 `MCP_URL` 和 `MCP_API_KEY` 指向部署环境。

真实 Claude Desktop、Cursor、VS Code 验收需在安装对应客户端的机器上复制示例配置，随后要求 Agent 列出工具并调用 UUID、哈希和 JWT 工具。自动化 CLI 测试不冒充这些第三方客户端的视觉或账户验收。

## 9. 故障排查

| 症状                         | 处理                                                  |
| ---------------------------- | ----------------------------------------------------- |
| `Missing API key` / `-32001` | 检查 `X-API-Key`，确认本地文件或 Worker Secret 已生效 |
| `-32003`                     | 为 Key 添加所需 Scope；`tools:read` 不能执行工具      |
| `-32005`                     | 等待 `retryAfterSeconds`，或调整每分钟限额            |
| `-32602`                     | 对照 `resources/read` 返回的 Schema 检查参数          |
| STDIO 无输出                 | 查看 `stderr`，确认使用打包后的 `bin/mcp-server.js`   |
| Workers 部署提示资源 ID      | 设置 KV ID；D1 可选；不要把 Secret 写入 TOML          |
| 指标没有跨实例累加           | 这是 isolate 本地指标，使用外部聚合层                 |
| 客户端看不到新工具           | 完全重启客户端并确认包版本；服务共 17 个操作          |

安全事件或 Key 泄露时，立即吊销本地 Key，或替换 Worker Secret 并删除旧值。审计只记录参数 SHA-256，不记录原始参数；但 IP、User-Agent、Key ID 仍应按隐私政策保护。
