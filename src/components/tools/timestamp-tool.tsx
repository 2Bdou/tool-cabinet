"use client"

import { useEffect, useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { CopyButton } from "@/components/copy-button"
import { Field, StatGrid } from "@/components/tool-kit"
import { formatLocal, parseInput, relative } from "@/lib/timestamp"

export function TimestampTool() {
  const [now, setNow] = useState(() => new Date())
  const [input, setInput] = useState("")

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const parsed = useMemo(() => parseInput(input), [input])

  const source = parsed ?? now

  return (
    <div className="flex flex-col gap-3">
      <StatGrid
        items={[
          { label: "当前秒", value: String(Math.floor(now.getTime() / 1000)) },
          { label: "当前毫秒", value: String(now.getTime()) },
          { label: "本地时间", value: formatLocal(now) },
          { label: "相对", value: parsed ? relative(parsed, now) : "现在" },
        ]}
      />
      <Field
        label="时间戳或日期"
        hint="支持秒、毫秒、ISO 字符串"
      >
        <Input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="例如 1710000000 或 2024-03-09T12:00:00Z"
        />
      </Field>
      {input && !parsed ? (
        <p className="text-sm text-[#ff8f6b]">无法解析这个时间。</p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        {([
          ["Unix 秒", String(Math.floor(source.getTime() / 1000))],
          ["Unix 毫秒", String(source.getTime())],
          ["ISO 8601", source.toISOString()],
          ["本地时间", formatLocal(source)],
        ] as Array<[string, string]>).map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border border-white/12 bg-black/20 p-3"
          >
            <div className="mb-1 flex items-center justify-between">
              <p className="text-xs text-muted-foreground">{label}</p>
              <CopyButton value={value} size="sm" />
            </div>
            <p className="font-mono text-sm break-all">{value}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setInput(String(Math.floor(now.getTime() / 1000)))}>
          填入当前秒
        </Button>
        <Button variant="outline" onClick={() => setInput("")}>
          跟随当前时间
        </Button>
      </div>
    </div>
  )
}
