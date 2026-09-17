"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { CopyButton } from "@/components/copy-button"
import { Field } from "@/components/tool-kit"

export function QrcodeTool() {
  const [text, setText] = useState("https://example.com")
  const [dataUrl, setDataUrl] = useState("")
  const [qrFor, setQrFor] = useState("")
  const [error, setError] = useState("")

  useEffect(() => {
    const value = text.trim()
    if (!value) return

    let cancelled = false
    import("qrcode")
      .then((QRCode) =>
        QRCode.toDataURL(value, {
          width: 320,
          margin: 2,
          errorCorrectionLevel: "M",
          color: { dark: "#0b1020", light: "#ffffff" },
        })
      )
      .then((url) => {
        if (!cancelled) {
          setDataUrl(url)
          setQrFor(value)
          setError("")
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrFor(value)
          setDataUrl("")
          setError("内容太长或无法生成二维码。")
        }
      })

    return () => {
      cancelled = true
    }
  }, [text])

  const shownUrl = qrFor === text.trim() ? dataUrl : ""

  function download() {
    if (!shownUrl) return
    const link = document.createElement("a")
    link.href = shownUrl
    link.download = "qrcode.png"
    link.click()
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <div className="flex flex-col gap-4">
        <Field label="文本或链接" hint="实时生成">
          <Textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="输入网址、名片信息或任意文本"
            className="min-h-40"
          />
        </Field>
        {error && qrFor === text.trim() ? (
          <p className="text-sm text-[#ff8f6b]">{error}</p>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <Button onClick={download} disabled={!shownUrl}>
            下载 PNG
          </Button>
          <CopyButton value={text.trim()} label="复制原文" />
        </div>
      </div>
      <div className="flex flex-col items-center justify-center rounded-2xl border border-white/12 bg-white/4 p-5">
        {shownUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={shownUrl}
            alt="生成的二维码"
            className="size-[220px] rounded-xl bg-white p-2"
          />
        ) : (
          <p className="text-sm text-muted-foreground">输入内容后显示二维码</p>
        )}
      </div>
    </div>
  )
}
