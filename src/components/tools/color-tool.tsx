"use client"

import { useMemo, useState } from "react"
import { Input } from "@/components/ui/input"
import { CopyButton } from "@/components/copy-button"
import { Field } from "@/components/tool-kit"
import { hexToRgb, rgbToHex, rgbToHsl } from "@/lib/color"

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
