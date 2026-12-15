export function formatJson(input: string, pretty: boolean) {
  const trimmed = input.trim()
  if (!trimmed) return { ok: true, text: "", error: "" }
  try {
    const parsed = JSON.parse(trimmed)
    return {
      ok: true,
      text: pretty ? JSON.stringify(parsed, null, 2) : JSON.stringify(parsed),
      error: "",
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "JSON 无法解析"
    return { ok: false, text: "", error: message }
  }
}
