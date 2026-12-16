# Changelog

All notable changes follow Semantic Versioning and are maintained by Release Please.

## Unreleased

### Fixed

- 修复 Next.js 静态导出构建：移除未安装的 `shadcn/tailwind.css` 导入，并将 `next/font/google` 改为系统字体栈，消除构建期对 Google Fonts 的网络依赖，使 `npm run build` 可离线稳定产出 `out/`。
- 修正 `deploy:pages` 脚本：`wrangler pages deploy` 不支持 `--config`，改为依赖对 `wrangler.jsonc` 的自动发现。
- 将 `compatibility_date` 对齐到 pinned workerd 支持的 `2026-08-06`（`wrangler.toml`、`wrangler.jsonc`、Miniflare 集成测试），修复 Worker 运行时启动失败。
- 修复 TypeScript 类型错误：`noUncheckedIndexedAccess` 下的工具数组解构、`createNodeRuntime` 环境变量类型、Pact v3 的 `states` 字段、Miniflare KV 类型。
- 为 ESLint 增加生成产物/临时目录忽略，并消除 `cf-handler`、k6 脚本的匿名默认导出等告警，使 `npm run lint` 零错误零警告。
- 修复 HTTP 集成测试的畸变请求缺少 JSON `content-type`，正确覆盖 `-32700` 解析错误路径。

### Verified

- `npm ci --dry-run --offline` 可解析完整依赖树（离线缓存齐备）。
- `npm run typecheck`、`npm run lint`、`npm run build`、`npm run test:coverage`、`npm run test:contract`、`npm run test:integration` 全部通过，覆盖率语句 98.08%、分支 94.59%、行 98.97%。
- 17 个 MCP 工具在 STDIO 与 HTTP 两种传输下均调用成功。

## [0.1.1](https://github.com/2Bdou/tool-cabinet/compare/tool-cabinet-mcp-v0.1.0...tool-cabinet-mcp-v0.1.1) (2026-12-16)


### Bug Fixes

* repair Cloudflare deploy config, resolve type/lint errors, harden tests ([6616e33](https://github.com/2Bdou/tool-cabinet/commit/6616e33226fab8564c6defcbdf7bfac453dcbd71))

## 0.1.0

### Features

- Add a standard MCP JSON-RPC server with STDIO and Streamable HTTP/SSE transports.
- Expose 14 tool categories as 17 operations with Zod input/output schemas.
- Add API keys, scopes, sliding-window rate limits, structured audits, Prometheus metrics, and OpenTelemetry hooks.
- Add Cloudflare Workers KV/D1 support, client examples, Pact contracts, Miniflare integration, Playwright flows, and k6 performance checks.
