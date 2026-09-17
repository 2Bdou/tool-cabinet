"use client"

import { useState } from "react"
import { CheckIcon, CopyIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { copyText } from "@/lib/clipboard"

export function CopyButton({
  value,
  label = "复制",
  className,
  variant = "outline",
  size = "default",
}: {
  value: string
  label?: string
  className?: string
  variant?: "outline" | "default" | "secondary" | "ghost"
  size?: "default" | "sm" | "lg"
}) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    const ok = await copyText(value)
    if (!ok) return
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1400)
  }

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={className}
      onClick={handleCopy}
      disabled={!value}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
      {copied ? "已复制" : label}
    </Button>
  )
}
