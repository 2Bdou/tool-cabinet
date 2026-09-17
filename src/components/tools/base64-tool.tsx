"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { CopyButton } from "@/components/copy-button"
import { ActionRow, Field, ResultBlock, ToggleChip } from "@/components/tool-kit"

function toBase64(input: string, urlSafe: boolean) {
  const bytes = new TextEncoder().encode(input)
  let binary = ""
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte)
  })
  const encoded = btoa(binary)
  return urlSafe
    ? encoded.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "")
    : encoded
}

function fromBase64(input: string) {
  const trimmed = input.trim()
  if (!trimmed) return ""
  const normalized = trimmed
    .replaceAll("-", "+")
    .replaceAll("_", "/")
    .replace(/\s/g, "")
  const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4))
  const binary = atob(normalized + pad)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export function Base64Tool() {
  const [mode, setMode] = useState<"encode" | "decode">("encode")
  const [input, setInput] = useState("工坊 · 工具箱")
  const [urlSafe, setUrlSafe] = useState(false)

  const { output, error } = useMemo(() => {
    if (!input) return { output: "", error: "" }
    try {
      return {
        output: mode === "encode" ? toBase64(input, urlSafe) : fromBase64(input),
        error: "",
      }
    } catch {
      return {
        output: "",
        error: mode === "encode" ? "编码失败，请检查输入。" : "不是合法的 Base64。",
      }
    }
  }, [input, mode, urlSafe])

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        <ToggleChip
          pressed={mode === "encode"}
          onPressedChange={() => setMode("encode")}
        >
          编码
        </ToggleChip>
        <ToggleChip
          pressed={mode === "decode"}
          onPressedChange={() => setMode("decode")}
        >
          解码
        </ToggleChip>
        <ToggleChip pressed={urlSafe} onPressedChange={setUrlSafe}>
          URL Safe
        </ToggleChip>
      </div>
      <Field
        label={mode === "encode" ? "原文" : "Base64"}
        hint="输入后即时转换"
      >
        <Textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={
            mode === "encode" ? "输入要编码的文本" : "输入要解码的 Base64"
          }
          className="min-h-36"
        />
      </Field>
      {error ? <p className="text-sm text-[#ff8f6b]">{error}</p> : null}
      <ActionRow>
        <Button
          variant="outline"
          onClick={() => {
            setInput(output)
            setMode(mode === "encode" ? "decode" : "encode")
          }}
          disabled={!output}
        >
          把结果送去{mode === "encode" ? "解码" : "编码"}
        </Button>
        <Button variant="ghost" onClick={() => setInput("")}>
          清空
        </Button>
        <CopyButton value={output} />
      </ActionRow>
      <Field label={mode === "encode" ? "编码结果" : "解码结果"}>
        <ResultBlock value={output} />
      </Field>
    </div>
  )
}
