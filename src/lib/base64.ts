export function toBase64(input: string, urlSafe: boolean) {
  const bytes = new TextEncoder().encode(input)
  let binary = ""
  bytes.forEach((byte) => {
    binary += String.fromCharCode(byte)
  })
  const encoded = btoa(binary)
  return urlSafe
    ? encoded.replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "")
    : encoded
}

export function fromBase64(input: string) {
  const trimmed = input.trim()
  if (!trimmed) return ""
  const normalized = trimmed
    .replaceAll("-", "+")
    .replaceAll("_", "/")
    .replace(/\s/g, "")
  const pad = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4))
  const binary = atob(normalized + pad)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}
