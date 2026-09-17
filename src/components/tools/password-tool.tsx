"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { CopyButton } from "@/components/copy-button"
import { ActionRow, Field, ResultBlock } from "@/components/tool-kit"

const SETS = {
  lower: "abcdefghijklmnopqrstuvwxyz",
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  number: "0123456789",
  symbol: "!@#$%^&*()-_=+[]{};:,.?/",
}

const AMBIGUOUS = new Set("O0oIl1|`'\"".split(""))

function randomChars(charset: string, length: number) {
  if (!charset) return ""
  const bytes = new Uint32Array(length)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (n) => charset[n % charset.length]).join("")
}

export function PasswordTool() {
  const [length, setLength] = useState(16)
  const [count, setCount] = useState(1)
  const [lower, setLower] = useState(true)
  const [upper, setUpper] = useState(true)
  const [number, setNumber] = useState(true)
  const [symbol, setSymbol] = useState(true)
  const [avoidAmbiguous, setAvoidAmbiguous] = useState(true)
  const [passwords, setPasswords] = useState<string[]>([])

  const charset = useMemo(() => {
    let next = ""
    if (lower) next += SETS.lower
    if (upper) next += SETS.upper
    if (number) next += SETS.number
    if (symbol) next += SETS.symbol
    if (avoidAmbiguous) {
      next = [...next].filter((ch) => !AMBIGUOUS.has(ch)).join("")
    }
    return next
  }, [lower, upper, number, symbol, avoidAmbiguous])

  function generate() {
    const size = Math.min(20, Math.max(1, Number(count) || 1))
    const len = Math.min(64, Math.max(4, Number(length) || 16))
    setCount(size)
    setLength(len)
    setPasswords(Array.from({ length: size }, () => randomChars(charset, len)))
  }

  const output = passwords.join("\n")

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="长度" hint="4–64">
          <Input
            type="number"
            min={4}
            max={64}
            value={length}
            onChange={(event) => setLength(Number(event.target.value))}
          />
        </Field>
        <Field label="条数" hint="最多 20">
          <Input
            type="number"
            min={1}
            max={20}
            value={count}
            onChange={(event) => setCount(Number(event.target.value))}
          />
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {(
          [
            ["小写字母", lower, setLower],
            ["大写字母", upper, setUpper],
            ["数字", number, setNumber],
            ["符号", symbol, setSymbol],
            ["排除易混字符", avoidAmbiguous, setAvoidAmbiguous],
          ] as const
        ).map(([label, checked, setter]) => (
          <label key={label} className="flex items-center gap-2 text-sm">
            <Switch checked={checked} onCheckedChange={setter} />
            {label}
          </label>
        ))}
      </div>
      <ActionRow>
        <Button onClick={generate} disabled={!charset}>
          生成密码
        </Button>
        <CopyButton value={output} label="复制全部" />
      </ActionRow>
      {!charset ? (
        <p className="text-sm text-[#ff8f6b]">至少勾选一种字符。</p>
      ) : null}
      <ResultBlock value={output} placeholder="点击生成后出现密码" />
    </div>
  )
}
