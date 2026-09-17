"use client"

import { useEffect, useState } from "react"
import { Textarea } from "@/components/ui/textarea"
import { CopyButton } from "@/components/copy-button"
import { Field } from "@/components/tool-kit"
import { hashAll, type HashResult } from "@/lib/hash"

const empty: HashResult = {
  md5: "",
  sha1: "",
  sha256: "",
  sha384: "",
  sha512: "",
}

const labels: { key: keyof HashResult; name: string }[] = [
  { key: "md5", name: "MD5" },
  { key: "sha1", name: "SHA-1" },
  { key: "sha256", name: "SHA-256" },
  { key: "sha384", name: "SHA-384" },
  { key: "sha512", name: "SHA-512" },
]

export function HashTool() {
  const [input, setInput] = useState("")
  const [hashedFor, setHashedFor] = useState("")
  const [result, setResult] = useState<HashResult>(empty)

  useEffect(() => {
    if (!input) return
    let cancelled = false
    hashAll(input).then((next) => {
      if (!cancelled) {
        setResult(next)
        setHashedFor(input)
      }
    })
    return () => {
      cancelled = true
    }
  }, [input])

  const shown = hashedFor === input ? result : empty

  return (
    <div className="flex flex-col gap-5">
      <Field label="原文" hint="UTF-8 字节">
        <Textarea
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder="输入要计算哈希的文本"
          className="min-h-32"
        />
      </Field>
      <div className="flex flex-col gap-3">
        {labels.map((item) => (
          <div
            key={item.key}
            className="rounded-xl border border-white/12 bg-black/20 p-3"
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <p className="text-xs tracking-wide text-muted-foreground">
                {item.name}
              </p>
              <CopyButton value={shown[item.key]} size="sm" />
            </div>
            <p className="font-mono text-[13px] leading-6 break-all">
              {shown[item.key] || "—"}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
