"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Switch } from "@/components/ui/switch"
import { CopyButton } from "@/components/copy-button"
import { ActionRow, Field, ResultBlock } from "@/components/tool-kit"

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
  const [mode, setMode] = useState("encode")
  const [input, setInput] = useState("")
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
      <Tabs
        value={mode}
        onValueChange={(value) => {
          if (typeof value === "string") setMode(value)
        }}
      >
        <TabsList>
          <TabsTrigger value="encode">编码</TabsTrigger>
          <TabsTrigger value="decode">解码</TabsTrigger>
        </TabsList>
        <TabsContent value={mode} className="mt-4 flex flex-col gap-4">
          <Field
            label={mode === "encode" ? "原文" : "Base64"}
            hint="UTF-8"
          >
            <Textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={
                mode === "encode"
                  ? "输入要编码的文本"
                  : "输入要解码的 Base64"
              }
              className="min-h-36"
            />
          </Field>
          <Field label="URL Safe">
            <div className="flex h-8 items-center gap-2">
              <Switch checked={urlSafe} onCheckedChange={setUrlSafe} />
              <span className="text-sm text-muted-foreground">
                用 - _ 替换 + /，并去掉 =
              </span>
            </div>
          </Field>
        </TabsContent>
      </Tabs>
      {error ? (
        <p className="text-sm text-[#ff8f6b]">{error}</p>
      ) : null}
      <ActionRow>
        <Button variant="outline" onClick={() => setInput("")}>
          清空
        </Button>
        <CopyButton value={output} />
      </ActionRow>
      <ResultBlock value={output} />
    </div>
  )
}
