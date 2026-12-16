# 工具参考

所有调用使用 `tools/call`，参数位于 `params.arguments`。成功结果同时包含 `structuredContent` 与 JSON 文本 `content`。本文列出 14 类工具的 17 个 MCP 操作。

通用错误：Schema 或业务输入错误为 `-32602`；未知方法为 `-32601`；内部错误为 `-32603`；认证/权限/限流分别为 `-32001`、`-32003`、`-32005`。服务不会返回内部堆栈。

## 1. UUID

### `tool_uuid_generate`

| 参数        | 类型    | 默认    | 限制       |
| ----------- | ------- | ------- | ---------- |
| `count`     | integer | `1`     | 1–100      |
| `uppercase` | boolean | `false` | 转大写     |
| `noHyphens` | boolean | `false` | 去掉连字符 |

输出 `{ "uuids": string[] }`，算法为 UUID v4。

```json
{ "name": "tool_uuid_generate", "arguments": { "count": 2, "uppercase": true, "noHyphens": true } }
```

## 2. Base64

### `tool_base64_encode`

输入 `{ "input": string, "urlSafe"?: boolean }`。`urlSafe` 默认 `false`；启用后使用 `-`、`_` 并去掉填充。输出 `{ "output": string }`。输入先按 UTF-8 编码。

### `tool_base64_decode`

输入同上，自动兼容标准/URL-safe 字符与空白。输出解码后的 UTF-8 文本。非法 Base64 返回 `-32602`。

```json
{ "name": "tool_base64_encode", "arguments": { "input": "你好", "urlSafe": true } }
```

## 3. 二维码

### `tool_qrcode_generate`

| 参数     | 类型    | 默认  | 限制                            |
| -------- | ------- | ----- | ------------------------------- |
| `text`   | string  | 必填  | 1–4096 字符，实际受 QR 容量限制 |
| `size`   | integer | `320` | 64–1024                         |
| `margin` | integer | `2`   | 0–16                            |

输出 `{ "pngBase64": string, "svg": string }`。PNG 值不包含 `data:` 前缀；SVG 是完整 XML 文本。

## 4. 哈希

### `tool_hash_compute`

输入 `{ "input": string, "algorithm": "md5"|"sha1"|"sha256"|"sha384"|"sha512" }`，输出小写十六进制 `{ "hash": string }`。

```json
{ "name": "tool_hash_compute", "arguments": { "input": "hello", "algorithm": "sha256" } }
```

`hello` 的 SHA-256 为 `2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824`。MD5/SHA-1 不应用于密码存储或数字签名。

## 5. 时间戳

### `tool_timestamp_convert`

| 参数    | 说明                                                         |
| ------- | ------------------------------------------------------------ |
| `input` | 有限数字或非空字符串                                         |
| `from`  | `seconds`、`millis`、`iso`；省略时数字按毫秒，字符串自动推断 |
| `to`    | `seconds`、`millis`、`iso`、`local`、`relative`，默认 `iso`  |

输出 `{ "result": string }`。`local` 使用服务器本地时区；`relative` 使用当前服务器时间并返回中文相对时间。负数秒/毫秒可表示 1970 年前时间。

## 6. JSON

### `tool_json_format`

输入 `{ "input": string, "action": "prettify"|"minify"|"validate" }`，输出 `{ "output": string, "valid": boolean, "error"?: string }`。

- `prettify`：两空格缩进。
- `minify`：移除无意义空白。
- `validate`：成功时原样返回输入，失败时 `valid=false` 且包含解析错误；这是数据结果，不是 JSON-RPC 异常。
- 空白输入是有效边界，返回空 `output`。

## 7. URL

### `tool_url_encode`

输入 `{ "input": string, "component"?: boolean }`，默认 `component=true`，使用 `encodeURIComponent`；否则使用 `encodeURI` 保留 URL 分隔符。输出 `{ "output": string }`。

### `tool_url_decode`

使用对应解码函数，并预先将 `+` 转为空格。非法 `%` 转义返回 `-32602`。输出 `{ "output": string }`。

## 8. 密码

### `tool_password_generate`

| 参数             | 类型    | 默认    | 限制                         |
| ---------------- | ------- | ------- | ---------------------------- |
| `length`         | integer | `16`    | 4–64                         |
| `charset`        | enum    | `all`   | `alphanum`、`symbols`、`all` |
| `excludeSimilar` | boolean | `false` | 排除 `O0oIl1` 等易混字符     |

输出 `{ "password": string }`，使用 Web Crypto 随机数。生产场景建议至少 16 位，并根据目标网站策略调整；不要记录到审计或 Prompt 日志。

## 9. 字数统计

### `tool_counter_count`

输入 `{ "text": string }`，输出：

| 字段          | 含义                                    |
| ------------- | --------------------------------------- |
| `chars`       | Unicode code point 数量                 |
| `words`       | 拉丁词数加 CJK 字数                     |
| `lines`       | 行数；空文本为 0                        |
| `bytes`       | UTF-8 字节数                            |
| `readTimeSec` | 按每分钟 400 词估算，非空文本至少 60 秒 |

## 10. 颜色

### `tool_color_convert`

输入 `{ "input": string, "from": "hex"|"rgb"|"hsl", "to": "hex"|"rgb"|"hsl" }`，输出 `{ "output": string }`。

- HEX 支持 `#rgb` 与 `#rrggbb`。
- RGB 支持 `rgb(r, g, b)`，数值取整并截断至 0–255。
- HSL 支持逗号或空格分隔，例如 `hsl(120 100% 25%)`；饱和度/亮度为 0–100，色相自动归一化。

## 11. JWT

### `tool_jwt_decode`

输入 `{ "token": string }`，输出 `{ "header": object, "payload": object, "exp"?: number, "valid": boolean }`。

要求三个点分段、Base64URL JSON 对象。`valid` 只检查 `exp` 是否晚于当前时间；不验证签名、issuer、audience 或 `nbf`。没有 `exp` 时 `valid=true`，但这并不表示安全。 malformed token 返回 `-32602`。

## 12. 大小写

### `tool_case_convert`

输入 `{ "input": string, "to": "upper"|"lower"|"title"|"camel"|"snake"|"kebab"|"pascal" }`，输出 `{ "output": string }`。命名风格转换会识别已有 camel humps、空白、下划线、点和连字符。

## 13. 图片 Base64

### `tool_image_base64`

输入 `{ "dataUrl": string }`，仅接受 `data:image/png|jpeg|gif|webp;base64,...`。输出 `{ "base64": string, "mimeType": string, "size": number }`。

`base64` 为去除空白后的规范值，`mimeType` 转小写，`size` 是解码字节数。最大解码图片 3 MiB，Data URL 字符串上限 4 MiB；非规范填充和非法字符会拒绝。此工具解析已有 Data URL，不上传或读取本地文件。

## 14. HTML 实体

### `tool_html_encode`

输入 `{ "input": string }`，把 `& < > \" '` 转为 `&amp; &lt; &gt; &quot; &#39;`，输出 `{ "output": string }`。其他字符原样保留。

### `tool_html_decode`

支持上述实体及 `&apos;`，最后解码 `&amp;`，避免二次递归解码。输入普通文本时原样返回。

## 完整调用示例

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "tool_color_convert",
    "arguments": { "input": "#ff0000", "from": "hex", "to": "hsl" }
  }
}
```

成功响应的 `result.structuredContent` 为 `{ "output": "hsl(0 100% 50%)" }`。
