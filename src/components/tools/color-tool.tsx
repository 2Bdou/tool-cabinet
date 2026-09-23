"use client"

import { useMemo, useState } from "react"
import { Input } from "@/components/ui/input"
import { CopyButton } from "@/components/copy-button"
import { Field } from "@/components/tool-kit"

function clamp(n: number) {
  return Math.min(255, Math.max(0, Math.round(n)))
}

function hexToRgb(hex: string) {
  const raw = hex.replace("#", "")
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : raw
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  }
}

function rgbToHex(r: number, g: number, b: number) {
  return (
    "#" +
    [r, g, b]
      .map((n) => clamp(n).toString(16).padStart(2, "0"))
      .join("")
  )
}

function rgbToHsl(r: number, g: number, b: number) {
  const rn = r / 255
  const gn = g / 255
  const bn = b / 255
  const max = Math.max(rn, gn, bn)
  const min = Math.min(rn, gn, bn)
  const l = (max + min) / 2
  if (max === min) {
    return { h: 0, s: 0, l: Math.round(l * 100) }
  }
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = 0
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0)
  else if (max === gn) h = (bn - rn) / d + 2
  else h = (rn - gn) / d + 4
  return {
    h: Math.round(h * 60),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  }
}

export function ColorTool() {
  const [hex, setHex] = useState("#7aa2ff")

  const rgb = useMemo(() => hexToRgb(hex) ?? { r: 122, g: 162, b: 255 }, [hex])
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b)
  const hexValue = rgbToHex(rgb.r, rgb.g, rgb.b)
  const rgbValue = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`
  const hslValue = `hsl(${hsl.h} ${hsl.s}% ${hsl.l}%)`

  return (
    <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
      <div className="flex flex-col gap-3">
        <div
          className="aspect-square rounded-2xl border border-white/12 shadow-[0_18px_50px_rgba(0,0,0,0.35)]"
          style={{ background: hexValue }}
        />
        <input
          type="color"
          value={hexValue}
          onChange={(event) => setHex(event.target.value)}
          className="h-10 w-full cursor-pointer rounded-lg border border-white/12 bg-transparent"
          aria-label="取色"
        />
      </div>
      <div className="flex flex-col gap-4">
        <Field label="HEX">
          <div className="flex gap-2">
            <Input
              value={hex}
              onChange={(event) => setHex(event.target.value)}
              className="font-mono uppercase"
            />
            <CopyButton value={hexValue} />
          </div>
        </Field>
        <Field label="RGB">
          <div className="flex gap-2">
            <Input value={rgbValue} readOnly className="font-mono" />
            <CopyButton value={rgbValue} />
          </div>
        </Field>
        <Field label="HSL">
          <div className="flex gap-2">
            <Input value={hslValue} readOnly className="font-mono" />
            <CopyButton value={hslValue} />
          </div>
        </Field>
      </div>
    </div>
  )
}
