export const SETS = {
  lower: "abcdefghijklmnopqrstuvwxyz",
  upper: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  number: "0123456789",
  symbol: "!@#$%^&*()-_=+[]{};:,.?/",
}

export const AMBIGUOUS = new Set("O0oIl1|`'\"".split(""))

export function randomChars(charset: string, length: number) {
  if (!charset) return ""
  const bytes = new Uint32Array(length)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (n) => charset[n % charset.length] ?? "").join("")
}

export function buildPasswordCharset(
  charset: "alphanum" | "symbols" | "all",
  excludeSimilar: boolean
) {
  let next = ""
  if (charset === "alphanum" || charset === "all") {
    next += SETS.lower + SETS.upper + SETS.number
  }
  if (charset === "symbols") next += SETS.symbol
  if (charset === "all") next += SETS.symbol
  if (excludeSimilar) {
    next = [...next].filter((ch) => !AMBIGUOUS.has(ch)).join("")
  }
  return next
}
