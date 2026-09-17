"use client"

import { useMemo, useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { Field, StatGrid } from "@/components/tool-kit"

function countWords(text: string) {
  const latin = text.match(/[A-Za-z0-9]+(?:['-][A-Za-z0-9]+)*/g)?.length ?? 0
  const cjk = text.match(/[\u3400-\u9fff]/g)?.length ?? 0
  return latin + cjk
}

export function CounterTool() {
  const [text, setText] = useState("")

  const stats = useMemo(() => {
    const chars = [...text].length
    const charsNoSpace = [...text.replace(/\s/g, "")].length
    const lines = text ? text.split(/\n/).length : 0
    const words = countWords(text)
    const bytes = new TextEncoder().encode(text).length
    const readMin = Math.max(1, Math.ceil(words / 400))
    return { chars, charsNoSpace, lines, words, bytes, readMin }
  }, [text])

  return (
    <div className="flex flex-col gap-5">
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
          className="min-h-56"
        />
      </Field>
    </div>
  )
}
