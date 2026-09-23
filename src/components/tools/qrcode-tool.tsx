"use client"

import { useMemo, useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { CopyButton } from "@/components/copy-button"
import { Field } from "@/components/tool-kit"
import { downloadQrPng, qrSvgDataUrl } from "@/lib/qrcode"

export function QrcodeTool() {
  const [text, setText] = useState("https://example.com")

  const { dataUrl, error } = useMemo(() => {
    const value = text.trim()
    if (!value) return { dataUrl: "", error: "" }
    try {
      return { dataUrl: qrSvgDataUrl(value), error: "" }
    } catch {
      return { dataUrl: "", error: "内容太长或无法生成二维码。" }
    }
  }, [text])

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_240px]">
      <div className="flex flex-col gap-4">
        <Field label="文本或链接" hint="实时生成">
          <Textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="输入网址、名片信息或任意文本"
            className="min-h-32"
          />
        </Field>
        {error ? <p className="text-sm text-[#ff8f6b]">{error}</p> : null}
        <div className="flex flex-wrap gap-2">
          <Button
            onClick={() => downloadQrPng(dataUrl)}
            disabled={!dataUrl}
          >
            下载 PNG
          </Button>
          <CopyButton value={text.trim()} label="复制原文" />
        </div>
      </div>
      <div className="flex flex-col items-center justify-center rounded-xl border border-white/10 bg-white/4 p-3">
        {dataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={dataUrl}
            alt="生成的二维码"
            className="size-[180px] rounded-lg bg-white p-1.5"
          />
        ) : (
          <p className="text-sm text-muted-foreground">输入内容后显示二维码</p>
        )}
      </div>
    </div>
  )
}
