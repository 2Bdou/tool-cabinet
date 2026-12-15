const DECIMAL = String.raw`[+-]?(?:\d+(?:\.\d*)?|\.\d+)`
const RGB_PATTERN = new RegExp(
  `^rgb\\(\\s*(${DECIMAL})\\s*,\\s*(${DECIMAL})\\s*,\\s*(${DECIMAL})\\s*\\)$`
)
const HSL_COMMA_PATTERN = new RegExp(
  `^hsl\\(\\s*(${DECIMAL})\\s*,\\s*(${DECIMAL})%\\s*,\\s*(${DECIMAL})%\\s*\\)$`
)
const HSL_SPACE_PATTERN = new RegExp(
  `^hsl\\(\\s*(${DECIMAL})\\s+(${DECIMAL})%\\s+(${DECIMAL})%\\s*\\)$`
)

function invalidColor(): never {
  throw new Error("Invalid color")
}

export function clamp(n: number) {
  return Math.min(255, Math.max(0, Math.round(n)))
}

export function hexToRgb(hex: string) {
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

export function rgbToHex(r: number, g: number, b: number) {
  return (
    "#" +
    [r, g, b]
      .map((n) => clamp(n).toString(16).padStart(2, "0"))
      .join("")
  )
}

export function rgbToHsl(r: number, g: number, b: number) {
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

export function hslToRgb(h: number, s: number, l: number) {
  if (![h, s, l].every(Number.isFinite) || s < 0 || s > 100 || l < 0 || l > 100) {
    invalidColor()
  }
  const hue = ((h % 360) + 360) % 360
  const saturation = s / 100
  const lightness = l / 100
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation
  const segment = hue / 60
  const x = chroma * (1 - Math.abs((segment % 2) - 1))
  let r = 0
  let g = 0
  let b = 0

  if (segment < 1) {
    r = chroma
    g = x
  } else if (segment < 2) {
    r = x
    g = chroma
  } else if (segment < 3) {
    g = chroma
    b = x
  } else if (segment < 4) {
    g = x
    b = chroma
  } else if (segment < 5) {
    r = x
    b = chroma
  } else {
    r = chroma
    b = x
  }

  const m = lightness - chroma / 2
  return {
    r: clamp((r + m) * 255),
    g: clamp((g + m) * 255),
    b: clamp((b + m) * 255),
  }
}

export function convertColor(
  input: string,
  from: "hex" | "rgb" | "hsl",
  to: "hex" | "rgb" | "hsl"
): string {
  let rgb: { r: number; g: number; b: number }

  if (from === "hex") {
    const parsed = hexToRgb(input)
    if (!parsed) invalidColor()
    rgb = parsed
  } else if (from === "rgb") {
    const match = RGB_PATTERN.exec(input.trim())
    if (!match) invalidColor()
    const r = Number(match[1])
    const g = Number(match[2])
    const b = Number(match[3])
    if (![r, g, b].every(Number.isFinite)) invalidColor()
    rgb = { r: clamp(r), g: clamp(g), b: clamp(b) }
  } else {
    const value = input.trim()
    const match =
      HSL_COMMA_PATTERN.exec(value) ?? HSL_SPACE_PATTERN.exec(value)
    if (!match) invalidColor()
    const h = Number(match[1])
    const s = Number(match[2])
    const l = Number(match[3])
    if (![h, s, l].every(Number.isFinite) || s < 0 || s > 100 || l < 0 || l > 100) {
      invalidColor()
    }
    rgb = hslToRgb(h, s, l)
  }

  if (to === "hex") return rgbToHex(rgb.r, rgb.g, rgb.b)
  if (to === "rgb") return `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`
  const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b)
  return `hsl(${hsl.h} ${hsl.s}% ${hsl.l}%)`
}
