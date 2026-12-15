import { describe, expect, it } from "vitest"
import { formatJson } from "../../../src/lib/json"
import { convertTimestamp, formatLocal, parseInput, relative } from "../../../src/lib/timestamp"

describe("JSON library", () => {
  it("formats, minifies, validates empty input, and reports parse errors", () => {
    expect(formatJson("{}", true)).toEqual({ ok: true, text: "{}", error: "" })
    expect(formatJson(' { "a": 1 } ', false)).toEqual({ ok: true, text: '{"a":1}', error: "" })
    expect(formatJson(" ", true)).toEqual({ ok: true, text: "", error: "" })
    const invalid = formatJson("{", true)
    expect(invalid.ok).toBe(false)
    expect(invalid.error).not.toBe("")
  })
})

describe("timestamp library", () => {
  it("parses seconds, milliseconds, ISO, empty, and invalid values", () => {
    expect(parseInput("0")?.toISOString()).toBe("1970-01-01T00:00:00.000Z")
    expect(parseInput("1000000000000")?.toISOString()).toBe("2001-09-09T01:46:40.000Z")
    expect(parseInput("1970-01-01")?.toISOString()).toBe("1970-01-01T00:00:00.000Z")
    expect(parseInput("")).toBeNull()
    expect(parseInput("invalid")).toBeNull()
    expect(formatLocal(new Date(0))).toMatch(/^\d{4}-01-01 /)
  })

  it("covers every relative-time unit and both directions", () => {
    const from = new Date("2020-01-01T00:00:00Z")
    expect(relative(from, from)).toBe("现在")
    expect(relative(from, new Date(from.getTime() + 1000))).toBe("1 秒前")
    expect(relative(from, new Date(from.getTime() + 60_000))).toBe("1 分钟前")
    expect(relative(from, new Date(from.getTime() + 3_600_000))).toBe("1 小时前")
    expect(relative(from, new Date(from.getTime() + 86_400_000))).toBe("1 天前")
    expect(relative(from, new Date(from.getTime() + 2_592_000_000))).toBe("1 个月前")
    expect(relative(from, new Date(from.getTime() + 31_536_000_000))).toBe("1 年前")
    expect(relative(new Date(from.getTime() + 1000), from)).toBe("1 秒后")
  })

  it("converts explicit and inferred values and validates invalid dates", () => {
    expect(convertTimestamp("1", "seconds", "millis")).toBe("1000")
    expect(convertTimestamp("1000", "millis", "seconds")).toBe("1")
    expect(convertTimestamp("1970-01-01T00:00:00Z", "iso", "iso")).toBe("1970-01-01T00:00:00.000Z")
    expect(convertTimestamp("0", undefined, "iso")).toBe("1970-01-01T00:00:00.000Z")
    expect(convertTimestamp(0, "millis", "local")).toMatch(/1970-01-01/)
    expect(convertTimestamp(0, "seconds", "relative", new Date(1000))).toBe("1 秒前")
    expect(() => convertTimestamp("", "seconds")).toThrow("Invalid timestamp")
    expect(() => convertTimestamp("x", "seconds")).toThrow("Invalid timestamp")
    expect(() => convertTimestamp(0, "iso")).toThrow("Invalid timestamp")
    expect(() => convertTimestamp("", "iso")).toThrow("Invalid timestamp")
    expect(() => convertTimestamp("", undefined)).toThrow("Invalid timestamp")
    expect(() => convertTimestamp(Number.MAX_VALUE, "millis")).toThrow("Invalid timestamp")
    expect(() => convertTimestamp(0, "seconds", "relative", new Date(Number.NaN))).toThrow(
      "Invalid timestamp",
    )
  })
})
