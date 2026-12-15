export function parseQuery(input: string) {
  try {
    const url = input.includes("://")
      ? new URL(input)
      : new URL(input, "https://example.invalid")
    const params = [...url.searchParams.entries()]
    if (params.length === 0) return ""
    return params.map(([key, value]) => `${key} = ${value}`).join("\n")
  } catch {
    return ""
  }
}

export function encodeUrl(input: string, component = true) {
  return component ? encodeURIComponent(input) : encodeURI(input)
}

export function decodeUrl(input: string, component = true) {
  const value = input.replaceAll("+", " ")
  return component ? decodeURIComponent(value) : decodeURI(value)
}
