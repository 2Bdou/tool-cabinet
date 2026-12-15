function pad(n: number) {
  return String(n).padStart(2, "0")
}

export function formatLocal(date: Date) {
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  return `${day} ${time}`
}

export function relative(from: Date, to: Date) {
  const diff = Math.round((to.getTime() - from.getTime()) / 1000)
  const abs = Math.abs(diff)
  const future = diff < 0
  const units: [number, string][] = [
    [31536000, "年"],
    [2592000, "个月"],
    [86400, "天"],
    [3600, "小时"],
    [60, "分钟"],
    [1, "秒"],
  ]
  for (const [seconds, label] of units) {
    if (abs >= seconds) {
      const value = Math.floor(abs / seconds)
      return future ? `${value} ${label}后` : `${value} ${label}前`
    }
  }
  return "现在"
}

export function parseInput(raw: string) {
  const value = raw.trim()
  if (!value) return null
  if (/^-?\d+$/.test(value)) {
    const num = Number(value)
    const ms = Math.abs(num) < 1e12 ? num * 1000 : num
    const date = new Date(ms)
    return Number.isNaN(date.getTime()) ? null : date
  }
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function invalidTimestamp(): never {
  throw new Error("Invalid timestamp")
}

function dateFromMilliseconds(ms: number) {
  if (!Number.isFinite(ms)) invalidTimestamp()
  const date = new Date(ms)
  if (!Number.isFinite(date.getTime())) invalidTimestamp()
  return date
}

export function convertTimestamp(
  input: number | string,
  from?: "seconds" | "millis" | "iso",
  to: "seconds" | "millis" | "iso" | "local" | "relative" = "iso",
  now: Date = new Date()
): string {
  let date: Date

  if (from === undefined) {
    if (typeof input === "number") {
      date = dateFromMilliseconds(input)
    } else {
      const parsed = parseInput(input)
      if (!parsed) invalidTimestamp()
      date = parsed
    }
  } else if (from === "iso") {
    if (typeof input !== "string") invalidTimestamp()
    const value = input.trim()
    if (!value) invalidTimestamp()
    date = dateFromMilliseconds(Date.parse(value))
  } else {
    const value = typeof input === "number" ? input : input.trim()
    if (value === "") invalidTimestamp()
    const numeric = Number(value)
    if (!Number.isFinite(numeric)) invalidTimestamp()
    date = dateFromMilliseconds(from === "seconds" ? numeric * 1000 : numeric)
  }

  if (to === "seconds") return String(Math.floor(date.getTime() / 1000))
  if (to === "millis") return String(date.getTime())
  if (to === "local") return formatLocal(date)
  if (to === "relative") {
    if (!Number.isFinite(now.getTime())) invalidTimestamp()
    return relative(date, now)
  }
  return date.toISOString()
}
