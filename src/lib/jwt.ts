export function decodeSegment(segment: string) {
  const normalized = segment.replaceAll("-", "+").replaceAll("_", "/")
  const pad =
    normalized.length % 4 === 0
      ? ""
      : "=".repeat(4 - (normalized.length % 4))
  const binary = atob(normalized + pad)
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export function pretty(json: string) {
  try {
    return JSON.stringify(JSON.parse(json), null, 2)
  } catch {
    return json
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function decodeJwt(
  token: string,
  now: Date = new Date()
): {
  header: Record<string, unknown>
  payload: Record<string, unknown>
  exp?: number
  valid: boolean
} {
  const parts = token.trim().split(".")
  if (parts.length !== 3) throw new Error("Invalid JWT")

  try {
    const headerValue: unknown = JSON.parse(decodeSegment(parts[0] ?? ""))
    const payloadValue: unknown = JSON.parse(decodeSegment(parts[1] ?? ""))
    if (!isRecord(headerValue) || !isRecord(payloadValue)) {
      throw new Error("Invalid JWT")
    }

    const exp = payloadValue.exp
    if (
      exp !== undefined &&
      (typeof exp !== "number" || !Number.isFinite(exp) || exp < 0)
    ) {
      throw new Error("Invalid JWT")
    }

    const valid = exp === undefined ? true : exp * 1000 > now.getTime()
    if (exp === undefined) {
      return {
        header: headerValue,
        payload: payloadValue,
        valid,
      }
    }
    return { header: headerValue, payload: payloadValue, exp, valid }
  } catch {
    throw new Error("Invalid JWT")
  }
}
