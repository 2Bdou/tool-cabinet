"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { CopyButton } from "@/components/copy-button"
import { ActionRow, Field, ResultBlock, ToggleChip } from "@/components/tool-kit"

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

  function generate(nextCount = count) {
    const size = Math.min(100, Math.max(1, Number(nextCount) || 1))
    setCount(size)
    setValues(Array.from({ length: size }, () => makeUuid()))
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="生成数量" hint="最多 100">
          <Input
            type="number"
            min={1}
            max={100}
            value={Number.isNaN(count) ? "" : count}
            onChange={(event) => {
              const next = Number(event.target.value)
              setCount(next)
            }}
          />
        </Field>
        <Field label="格式">
          <div className="flex h-8 items-center gap-2">
            <ToggleChip pressed={uppercase} onPressedChange={setUppercase}>
              大写
            </ToggleChip>
            <ToggleChip pressed={hyphens} onPressedChange={setHyphens}>
              连字符
            </ToggleChip>
          </div>
        </Field>
      </div>
      <ActionRow>
        <Button onClick={() => generate()}>生成 {Math.max(1, Number(count) || 1)} 条 UUID</Button>
        <CopyButton value={output} label="复制全部" />
      </ActionRow>
      <ResultBlock value={output} placeholder="点击生成后会出现 UUID" />
    </div>
  )
}
