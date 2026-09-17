"use client"

import { useMemo, useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { CopyButton } from "@/components/copy-button"
import { Field, ResultBlock, ToggleChip } from "@/components/tool-kit"

const MAP: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
}

function encode(text: string) {
  return text.replace(/[&<>"']/g, (ch) => MAP[ch])
}

function decode(text: string) {
  return text
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#39;", "'")
    .replaceAll("&apos;", "'")
    .replaceAll("&amp;", "&")
}

export function HtmlTool() {
  const [mode, setMode] = useState<"encode" | "decode">("encode")
  const [input, setInput] = useState('<div class="box">工坊 & 工具</div>')

  const output = useMemo(
    () => (mode === "encode" ? encode(input) : decode(input)),
    [input, mode]
  )

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-2">
        <ToggleChip
          pressed={mode === "encode"}
          onPressedChange={() => setMode("encode")}
        >
          转成实体
        </ToggleChip>
        <ToggleChip
          pressed={mode === "decode"}
          onPressedChange={() => setMode("decode")}
        >
          还原实体
        </ToggleChip>
      </div>
      <Field label="输入">
        <Textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          className="min-h-36 font-mono"
        />
      </Field>
      <div className="flex justify-end">
        <CopyButton value={output} />
      </div>
      <ResultBlock value={output} />
    </div>
  )
}
