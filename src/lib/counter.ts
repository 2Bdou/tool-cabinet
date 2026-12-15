export function countWords(text: string) {
  const latin = text.match(/[A-Za-z0-9]+(?:['-][A-Za-z0-9]+)*/g)?.length ?? 0
  const cjk = text.match(/[\u3400-\u9fff]/g)?.length ?? 0
  return latin + cjk
}

export function countText(text: string) {
  const chars = [...text].length
  const charsNoSpace = [...text.replace(/\s/g, "")].length
  const lines = text ? text.split(/\n/).length : 0
  const words = countWords(text)
  const bytes = new TextEncoder().encode(text).length
  const readMin = Math.max(1, Math.ceil(words / 400))
  const readTimeSec = text ? readMin * 60 : 0
  return { chars, charsNoSpace, lines, words, bytes, readMin, readTimeSec }
}
