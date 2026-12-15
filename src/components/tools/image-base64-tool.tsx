"use client"

import { useState } from "react"
import { CopyButton } from "@/components/copy-button"
import { Field, ResultBlock } from "@/components/tool-kit"

export function ImageBase64Tool() {
  const [dataUrl, setDataUrl] = useState("")
  const [name, setName] = useState("")
  const [error, setError] = useState("")

  function readFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("请选择图片文件。")
      return
    }
    if (file.size > 3 * 1024 * 1024) {
      setError("图片请小于 3MB，以免浏览器卡住。")
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setDataUrl(String(reader.result ?? ""))
      setName(file.name)
      setError("")
    }
    reader.onerror = () => setError("读取失败，换一张图试试。")
    reader.readAsDataURL(file)
  }

  const raw = dataUrl.includes(",") ? dataUrl.split(",")[1] ?? dataUrl : dataUrl

  return (
    <div className="flex flex-col gap-3">
      <label
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault()
          const file = event.dataTransfer.files[0]
          if (file) readFile(file)
        }}
        className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-white/16 bg-white/4 px-4 py-10 text-center hover:border-[rgba(122,162,255,0.45)]"
      >
        <input
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) readFile(file)
          }}
        />
        <p className="font-medium">把图片拖到这里，或点击选择</p>
        <p className="mt-1 text-sm text-muted-foreground">
          PNG / JPG / GIF / WebP，最大 3MB
        </p>
      </label>
      {error ? <p className="text-sm text-[#ff8f6b]">{error}</p> : null}
      {dataUrl ? (
        <>
          <div className="flex items-center justify-center rounded-2xl border border-white/12 bg-black/20 p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={dataUrl}
              alt={name || "预览"}
              className="max-h-48 max-w-full rounded-lg"
            />
          </div>
          <Field label="Data URL" hint={name}>
            <div className="flex justify-end">
              <CopyButton value={dataUrl} size="sm" />
            </div>
            <ResultBlock value={dataUrl} className="max-h-40 overflow-y-auto" />
          </Field>
          <Field label="纯 Base64">
            <div className="flex justify-end">
              <CopyButton value={raw} size="sm" />
            </div>
            <ResultBlock value={raw} className="max-h-40 overflow-y-auto" />
          </Field>
        </>
      ) : null}
    </div>
  )
}
