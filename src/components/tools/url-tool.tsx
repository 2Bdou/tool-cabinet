"use client"

import { useMemo, useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { CopyButton } from "@/components/copy-button"
import { Field, ResultBlock, ToggleChip } from "@/components/tool-kit"
import { decodeUrl, encodeUrl, parseQuery } from "@/lib/url"

export function UrlTool() {
  const [mode, setMode] = useState<"encode" | "decode">("encode")
  const [input, setInput] = useState("https://example.com/search?q=工坊")

  const encoded = useMemo(() => encodeUrl(input), [input])

  const decoded = useMemo(() => {
    try {
      return { text: decodeUrl(input), error: "" }
    } catch {
      return { text: "", error: "不是合法的百分号编码。" }
    }
  }, [input])

  const output = mode === "encode" ? encoded : decoded.text
  const error = mode === "decode" ? decoded.error : ""
  const query = parseQuery(input)

  return (
    <div className="flex flex-col gap-3">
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
      </div>
      <Field label={mode === "encode" ? "原文" : "编码文本"}>
        <Textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={
            mode === "encode"
              ? "https://example.com/search?q=工坊"
              : "%E5%B7%A5%E5%9D%8A"
          }
          className="min-h-32"
        />
      </Field>
      {error ? <p className="text-sm text-[#ff8f6b]">{error}</p> : null}
      <div className="flex justify-end">
        <CopyButton value={output} />
      </div>
      <ResultBlock value={output} />
      {query ? (
        <Field label="查询参数">
          <ResultBlock value={query} className="min-h-20" />
        </Field>
      ) : null}
    </div>
  )
}
