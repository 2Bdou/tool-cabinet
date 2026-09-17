"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { CopyButton } from "@/components/copy-button"
import { ActionRow, Field, ResultBlock } from "@/components/tool-kit"

function makeUuid() {
  return crypto.randomUUID()
}

function formatUuid(value: string, uppercase: boolean, hyphens: boolean) {
  const next = hyphens ? value : value.replaceAll("-", "")
  return uppercase ? next.toUpperCase() : next
}

export function UuidTool() {
  const [count, setCount] = useState(1)
  const [uppercase, setUppercase] = useState(false)
  const [hyphens, setHyphens] = useState(true)
  const [values, setValues] = useState<string[]>(() => [makeUuid()])

  const output = useMemo(
    () => values.map((item) => formatUuid(item, uppercase, hyphens)).join("\n"),
    [values, uppercase, hyphens]
  )

  function generate() {
    const size = Math.min(100, Math.max(1, Number(count) || 1))
    setCount(size)
    setValues(Array.from({ length: size }, () => makeUuid()))
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="生成数量" hint="最多 100">
          <Input
            type="number"
            min={1}
            max={100}
            value={count}
            onChange={(event) => setCount(Number(event.target.value))}
          />
        </Field>
        <Field label="大写">
          <div className="flex h-8 items-center gap-2">
            <Switch checked={uppercase} onCheckedChange={setUppercase} />
            <span className="text-sm text-muted-foreground">
              {uppercase ? "ABC-DEF" : "abc-def"}
            </span>
          </div>
        </Field>
        <Field label="连字符">
          <div className="flex h-8 items-center gap-2">
            <Switch checked={hyphens} onCheckedChange={setHyphens} />
            <span className="text-sm text-muted-foreground">
              {hyphens ? "保留 -" : "去掉 -"}
            </span>
          </div>
        </Field>
      </div>
      <ActionRow>
        <Button onClick={generate}>生成 UUID v4</Button>
        <CopyButton value={output} label="复制全部" />
      </ActionRow>
      <ResultBlock value={output} placeholder="点击生成后会出现 UUID" />
    </div>
  )
}
