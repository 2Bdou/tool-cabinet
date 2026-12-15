"use client"

import { useMemo, useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { Field, StatGrid } from "@/components/tool-kit"
import { countText } from "@/lib/counter"

export function CounterTool() {
  const [text, setText] = useState("")

  const stats = useMemo(() => countText(text), [text])

  return (
    <div className="flex flex-col gap-3">
      <StatGrid
        items={[
          { label: "字符", value: String(stats.chars) },
          { label: "不计空白", value: String(stats.charsNoSpace) },
          { label: "词 / 汉字", value: String(stats.words) },
          { label: "行数", value: String(stats.lines) },
          { label: "UTF-8 字节", value: String(stats.bytes) },
          { label: "阅读约", value: text ? `${stats.readMin} 分钟` : "—" },
        ]}
      />
      <Field label="文本">
        <Textarea
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="粘贴文章、文案或代码"
          className="min-h-40"
        />
      </Field>
    </div>
  )
}
