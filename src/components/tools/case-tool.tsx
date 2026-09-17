"use client"

import { useMemo, useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { CopyButton } from "@/components/copy-button"
import { Field } from "@/components/tool-kit"

function toTitle(text: string) {
  return text.replace(/\w\S*/g, (word) => {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
  })
}

function words(text: string) {
  return text
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_\-.]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((item) => item.toLowerCase())
}

function toCamel(text: string) {
  const list = words(text)
  return list
    .map((item, index) =>
      index === 0 ? item : item.charAt(0).toUpperCase() + item.slice(1)
    )
    .join("")
}

function toPascal(text: string) {
  return words(text)
    .map((item) => item.charAt(0).toUpperCase() + item.slice(1))
    .join("")
}

export function CaseTool() {
  const [input, setInput] = useState("Hello Gongfang Toolbox")

  const variants = useMemo(
    () => [
      ["大写", input.toUpperCase()],
      ["小写", input.toLowerCase()],
      ["标题", toTitle(input)],
      ["驼峰 camelCase", toCamel(input)],
      ["帕斯卡 PascalCase", toPascal(input)],
      ["蛇形 snake_case", words(input).join("_")],
      ["短横 kebab-case", words(input).join("-")],
      ["常量 CONSTANT_CASE", words(input).join("_").toUpperCase()],
    ],
    [input]
  )

  return (
    <div className="flex flex-col gap-5">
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
