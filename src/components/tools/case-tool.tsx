"use client"

import { useMemo, useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { CopyButton } from "@/components/copy-button"
import { Field } from "@/components/tool-kit"
import { convertCase, words } from "@/lib/case"

export function CaseTool() {
  const [input, setInput] = useState("Hello Gongfang Toolbox")

  const variants = useMemo<Array<[string, string]>>(
    () => [
      ["大写", convertCase(input, "upper")],
      ["小写", convertCase(input, "lower")],
      ["标题", convertCase(input, "title")],
      ["驼峰 camelCase", convertCase(input, "camel")],
      ["帕斯卡 PascalCase", convertCase(input, "pascal")],
      ["蛇形 snake_case", convertCase(input, "snake")],
      ["短横 kebab-case", convertCase(input, "kebab")],
      ["常量 CONSTANT_CASE", words(input).join("_").toUpperCase()],
    ],
    [input]
  )

  return (
    <div className="flex flex-col gap-3">
      <Field label="原文">
        <Textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          className="min-h-28"
        />
      </Field>
      <div className="flex flex-col gap-3">
        {variants.map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl border border-white/12 bg-black/20 p-3"
          >
            <div className="mb-1 flex items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">{label}</p>
              <CopyButton value={value} size="sm" />
            </div>
            <p className="font-mono text-sm break-all">{value || "—"}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
