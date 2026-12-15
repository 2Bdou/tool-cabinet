"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { CopyButton } from "@/components/copy-button"
import { ActionRow, Field, ResultBlock } from "@/components/tool-kit"
import { formatJson } from "@/lib/json"

export function JsonTool() {
  const [input, setInput] = useState('{\n  "hello": "工坊"\n}')

  const result = useMemo(() => formatJson(input, true), [input])

  function apply(pretty: boolean) {
    const next = formatJson(input, pretty)
    if (next.ok) setInput(next.text)
  }

  return (
    <div className="flex flex-col gap-3">
      <Field label="JSON" hint={result.ok ? "语法正确" : "有错误"}>
        <Textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          className="min-h-36 font-mono"
          aria-invalid={!result.ok}
        />
      </Field>
      {result.error ? (
        <p className="text-sm text-[#ff8f6b]">{result.error}</p>
      ) : null}
      <ActionRow>
        <Button onClick={() => apply(true)}>美化</Button>
        <Button variant="outline" onClick={() => apply(false)}>
          压缩
        </Button>
        <CopyButton value={result.text} />
      </ActionRow>
      <ResultBlock value={result.text} placeholder="有效 JSON 会显示在这里" />
    </div>
  )
}
