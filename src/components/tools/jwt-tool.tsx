"use client"

import { useMemo, useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { CopyButton } from "@/components/copy-button"
import { Field, ResultBlock } from "@/components/tool-kit"

function decodeSegment(segment: string) {
  const normalized = segment.replaceAll("-", "+").replaceAll("_", "/")
  const pad =
    normalized.length % 4 === 0
      ? ""
      : "=".repeat(4 - (normalized.length % 4))
  const binary = atob(normalized + pad)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

function pretty(json: string) {
  try {
    return JSON.stringify(JSON.parse(json), null, 2)
  } catch {
    return json
  }
}

export function JwtTool() {
  const [token, setToken] = useState("")

  const parsed = useMemo(() => {
    const raw = token.trim()
    if (!raw) return null
    const parts = raw.split(".")
    if (parts.length < 2) {
      return { error: "JWT 至少包含 Header 和 Payload 两段。" }
    }
    try {
      const header = pretty(decodeSegment(parts[0]))
      const payload = pretty(decodeSegment(parts[1]))
      let exp = ""
      try {
        const data = JSON.parse(payload) as { exp?: number; iat?: number }
        if (data.exp) {
          exp = new Date(data.exp * 1000).toLocaleString()
        }
      } catch {
        exp = ""
      }
      return { header, payload, exp, error: "" }
    } catch {
      return { error: "无法解码，请确认这是 Base64URL 格式的 JWT。" }
    }
  }, [token])

  return (
    <div className="flex flex-col gap-5">
      <Field label="Token" hint="只解码，不校验签名">
        <Textarea
          value={token}
          onChange={(event) => setToken(event.target.value)}
          placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0In0.xxx"
          className="min-h-32 font-mono"
        />
      </Field>
      {parsed?.error ? (
        <p className="text-sm text-[#ff8f6b]">{parsed.error}</p>
      ) : null}
      {parsed && !parsed.error ? (
        <>
          {parsed.exp ? (
            <p className="text-sm text-[#9aa6c3]">过期时间：{parsed.exp}</p>
          ) : null}
          <Field label="Header">
            <div className="flex justify-end">
              <CopyButton value={parsed.header ?? ""} size="sm" />
            </div>
            <ResultBlock value={parsed.header ?? ""} className="min-h-24" />
          </Field>
          <Field label="Payload">
            <div className="flex justify-end">
              <CopyButton value={parsed.payload ?? ""} size="sm" />
            </div>
            <ResultBlock value={parsed.payload ?? ""} className="min-h-24" />
          </Field>
        </>
      ) : null}
    </div>
  )
}
