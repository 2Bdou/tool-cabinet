const MAX_IMAGE_SIZE = 3 * 1024 * 1024
const BASE64_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
const BASE64_PATTERN = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/

function invalidImageDataUrl(): never {
  throw new Error("Invalid image data URL")
}

function hasCanonicalPadding(value: string) {
  const padding = value.endsWith("==") ? 2 : value.endsWith("=") ? 1 : 0
  if (padding === 0) return true
  const finalIndex = BASE64_ALPHABET.indexOf(
    value[value.length - padding - 1] ?? ""
  )
  if (finalIndex < 0) return false
  return padding === 2 ? (finalIndex & 15) === 0 : (finalIndex & 3) === 0
}

function decodeBase64(value: string) {
  try {
    return atob(value)
  } catch {
    return invalidImageDataUrl()
  }
}

export function parseImageDataUrl(dataUrl: string): {
  base64: string
  mimeType: string
  size: number
} {
  const match = /^data:(image\/(?:png|jpeg|gif|webp));base64,([\s\S]*)$/i.exec(
    dataUrl
  )
  if (!match) invalidImageDataUrl()
  const mimeType = match[1]?.toLowerCase()
  const base64 = match[2] ?? ""
  if (!mimeType) invalidImageDataUrl()

  const normalized = base64.replace(/\s/g, "")
  if (
    normalized.length % 4 !== 0 ||
    !BASE64_PATTERN.test(normalized) ||
    !hasCanonicalPadding(normalized)
  ) {
    invalidImageDataUrl()
  }

  const padding = normalized.endsWith("==")
    ? 2
    : normalized.endsWith("=")
      ? 1
      : 0
  const expectedSize = (normalized.length / 4) * 3 - padding
  if (expectedSize > MAX_IMAGE_SIZE) {
    throw new Error("Image data exceeds 3 MiB")
  }

  const binary = decodeBase64(normalized)
  if (binary.length !== expectedSize) invalidImageDataUrl()
  if (binary.length > MAX_IMAGE_SIZE) {
    throw new Error("Image data exceeds 3 MiB")
  }

  return { base64: normalized, mimeType, size: binary.length }
}
