export type ToolCategory = "encode" | "generate" | "text" | "dev"

export type Tool = {
  slug: string
  name: string
  description: string
  icon: string
  category: ToolCategory
}

export const CATEGORIES: { id: ToolCategory | "all"; name: string }[] = [
  { id: "all", name: "全部" },
  { id: "encode", name: "编码转换" },
  { id: "generate", name: "生成器" },
  { id: "text", name: "文本处理" },
  { id: "dev", name: "开发辅助" },
]

export const tools: Tool[] = [
  {
    slug: "uuid",
    name: "UUID 生成",
    description: "批量生成 UUID v4，可去掉连字符、转成大写，复制一条或全部。",
    icon: "🪪",
    category: "generate",
  },
  {
    slug: "base64",
    name: "Base64 编解码",
    description: "文本与 Base64 互转，支持 URL Safe。编码解码都在本地完成。",
    icon: "🔤",
    category: "encode",
  },
  {
    slug: "qrcode",
    name: "文字转二维码",
    description: "把链接或任意文本生成二维码图片，可下载 PNG，不经过服务器。",
    icon: "▣",
    category: "generate",
  },
  {
    slug: "hash",
    name: "哈希计算",
    description: "计算 MD5、SHA-1、SHA-256、SHA-384、SHA-512，适合校验字符串。",
    icon: "🔒",
    category: "dev",
  },
  {
    slug: "timestamp",
    name: "时间戳转换",
    description: "Unix 秒 / 毫秒与日期互转，对照 ISO、本地时间和相对描述。",
    icon: "⏱️",
    category: "dev",
  },
  {
    slug: "json",
    name: "JSON 格式化",
    description: "美化、压缩、校验 JSON。语法错误会标出行号，方便排查。",
    icon: "{ }",
    category: "text",
  },
  {
    slug: "url",
    name: "URL 编解码",
    description: "encodeURIComponent 与 decode，顺手拆查询参数。",
    icon: "🔗",
    category: "encode",
  },
  {
    slug: "password",
    name: "密码生成",
    description: "按长度和字符集生成随机密码，可排除易混字符。",
    icon: "🔑",
    category: "generate",
  },
  {
    slug: "counter",
    name: "字数统计",
    description: "统计字数、词数、行数、字节，以及中英阅读耗时。",
    icon: "🧮",
    category: "text",
  },
  {
    slug: "color",
    name: "颜色转换",
    description: "取色并在 HEX、RGB、HSL 之间转换，一键复制常用写法。",
    icon: "🎨",
    category: "dev",
  },
  {
    slug: "jwt",
    name: "JWT 解析",
    description: "解码 Header 与 Payload，查看过期时间。不做签名校验。",
    icon: "🎫",
    category: "encode",
  },
  {
    slug: "case",
    name: "大小写转换",
    description: "一键转大写、小写、标题、驼峰、蛇形、短横线命名。",
    icon: "Aa",
    category: "text",
  },
  {
    slug: "image-base64",
    name: "图片转 Base64",
    description: "把本地图片转成 Data URL 或纯 Base64，适合内嵌小图标。",
    icon: "🖼️",
    category: "encode",
  },
  {
    slug: "html",
    name: "HTML 实体",
    description: "把 & < > 等字符转成实体，或把实体还原成原文。",
    icon: "&;",
    category: "encode",
  },
]

export function getTool(slug: string) {
  return tools.find((tool) => tool.slug === slug)
}

export function getRelatedTools(slug: string, limit = 3) {
  const current = getTool(slug)
  if (!current) return []
  return tools
    .filter((tool) => tool.slug !== slug && tool.category === current.category)
    .slice(0, limit)
}

export function categoryLabel(id: Tool["category"]) {
  return CATEGORIES.find((item) => item.id === id)?.name ?? id
}
