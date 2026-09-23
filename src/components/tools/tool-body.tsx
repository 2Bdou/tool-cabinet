"use client"

import type { ComponentType } from "react"
import { Base64Tool } from "@/components/tools/base64-tool"
import { CaseTool } from "@/components/tools/case-tool"
import { ColorTool } from "@/components/tools/color-tool"
import { CounterTool } from "@/components/tools/counter-tool"
import { HashTool } from "@/components/tools/hash-tool"
import { HtmlTool } from "@/components/tools/html-tool"
import { ImageBase64Tool } from "@/components/tools/image-base64-tool"
import { JsonTool } from "@/components/tools/json-tool"
import { JwtTool } from "@/components/tools/jwt-tool"
import { PasswordTool } from "@/components/tools/password-tool"
import { QrcodeTool } from "@/components/tools/qrcode-tool"
import { TimestampTool } from "@/components/tools/timestamp-tool"
import { UrlTool } from "@/components/tools/url-tool"
import { UuidTool } from "@/components/tools/uuid-tool"

const registry: Record<string, ComponentType> = {
  uuid: UuidTool,
  base64: Base64Tool,
  qrcode: QrcodeTool,
  hash: HashTool,
  timestamp: TimestampTool,
  json: JsonTool,
  url: UrlTool,
  password: PasswordTool,
  counter: CounterTool,
  color: ColorTool,
  jwt: JwtTool,
  case: CaseTool,
  "image-base64": ImageBase64Tool,
  html: HtmlTool,
}

export function ToolBody({ slug }: { slug: string }) {
  const Component = registry[slug]
  if (!Component) return null
  return (
    <div className="rounded-[14px] border border-white/10 bg-white/5 p-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] backdrop-blur-[8px] sm:p-4">
      <Component />
    </div>
  )
}
