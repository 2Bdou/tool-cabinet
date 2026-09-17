"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { CopyButton } from "@/components/copy-button"
import { ActionRow, Field, ResultBlock } from "@/components/tool-kit"

function formatJson(input: string, pretty: boolean) {
  const trimmed = input.trim()
  if (!trimmed) return { ok: true, text: "", error: "" }
  try {
    const parsed = JSON.parse(trimmed)
    return {
      ok: true,
      text: pretty ? JSON.stringify(parsed, null, 2) : JSON.stringify(parsed),
      error: "",
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "JSON 无法解析"
    return { ok: false, text: "", error: message }
  }
}

export function JsonTool() {
  const [input, setInput] = useState('{\n  "hello": "工坊"\n}')
  const [pretty, setPretty] = useState(true)

  const result = useMemo(() => formatJson(input, pretty), [input, pretty])

  return (
    <div className="flex flex-col gap-5">
      <Field label="JSON" hint={result.ok ? "语法正确" : "有错误"}>
        <Textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          className="min-h-48 font-mono"
          aria-invalid={!result.ok}
        />
      </Field>
      {result.error ? (
        <p className="text-sm text-[#ff8f6b]">{result.error}</p>
      ) : null}
      <ActionRow>
        <Button onClick={() => setPretty(true)}>美化</Button>
        <Button variant="outline" onClick={() => setPretty(false)}>
          压缩
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            const next = formatJson(input, pretty)
            if (next.ok) setInput(next.text)
          }}
        >
          写回输入框
        </Button>
        <CopyButton value={result.text} />
      </ActionRow>
      <ResultBlock value={result.text} placeholder="有效 JSON 会显示在这里" />
    </div>
  )
}
