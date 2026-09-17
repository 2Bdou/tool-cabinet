"use client"

import { useMemo, useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { CopyButton } from "@/components/copy-button"
import { Field, ResultBlock } from "@/components/tool-kit"

function parseQuery(input: string) {
  try {
    const url = input.includes("://")
      ? new URL(input)
      : new URL(input, "https://example.invalid")
    const params = [...url.searchParams.entries()]
    if (params.length === 0) return ""
    return params.map(([key, value]) => `${key} = ${value}`).join("\n")
  } catch {
    return ""
  }
}

export function UrlTool() {
  const [mode, setMode] = useState("encode")
  const [input, setInput] = useState("")

  const encoded = useMemo(() => encodeURIComponent(input), [input])

  const decoded = useMemo(() => {
    try {
      return { text: decodeURIComponent(input.replaceAll("+", " ")), error: "" }
    } catch {
      return { text: "", error: "不是合法的百分号编码。" }
    }
  }, [input])

  const output = mode === "encode" ? encoded : decoded.text
  const error = mode === "decode" ? decoded.error : ""
  const query = parseQuery(input)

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
        <TabsContent value={mode} className="mt-4">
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
        </TabsContent>
      </Tabs>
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
