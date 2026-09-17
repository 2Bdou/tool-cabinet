"use client"

import { useMemo, useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { CopyButton } from "@/components/copy-button"
import { Field, ResultBlock } from "@/components/tool-kit"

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
  const [mode, setMode] = useState("encode")
  const [input, setInput] = useState("<div class=\"box\">工坊 & 工具</div>")

  const output = useMemo(
    () => (mode === "encode" ? encode(input) : decode(input)),
    [input, mode]
  )

  return (
    <div className="flex flex-col gap-5">
      <Tabs
        value={mode}
        onValueChange={(value) => {
          if (typeof value === "string") setMode(value)
        }}
      >
        <TabsList>
          <TabsTrigger value="encode">转成实体</TabsTrigger>
          <TabsTrigger value="decode">还原实体</TabsTrigger>
        </TabsList>
        <TabsContent value={mode} className="mt-4">
          <Field label="输入">
            <Textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              className="min-h-36 font-mono"
            />
          </Field>
        </TabsContent>
      </Tabs>
      <div className="flex justify-end">
        <CopyButton value={output} />
      </div>
      <ResultBlock value={output} />
    </div>
  )
}
