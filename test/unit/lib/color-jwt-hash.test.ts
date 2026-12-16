import { createHash } from "node:crypto"
import { describe, expect, it } from "vitest"
import { clamp, convertColor, hexToRgb, hslToRgb, rgbToHex, rgbToHsl } from "../../../src/lib/color"
import { hashAll, hashText } from "../../../src/lib/hash"
import { decodeJwt, decodeSegment, pretty } from "../../../src/lib/jwt"
import { md5 } from "../../../src/lib/md5"

describe("color library", () => {
  it("covers grayscale, red, green, and blue HSL branches", () => {
    expect(clamp(-1)).toBe(0)
    expect(clamp(300)).toBe(255)
    expect(clamp(1.6)).toBe(2)
    expect(hexToRgb("#abc")).toEqual({ r: 170, g: 187, b: 204 })
    expect(hexToRgb("bad")).toEqual({ r: 187, g: 170, b: 221 })
    expect(hexToRgb("not-a-color")).toBeNull()
    expect(rgbToHex(255, 0, 0)).toBe("#ff0000")
    expect(rgbToHsl(128, 128, 128)).toEqual({ h: 0, s: 0, l: 50 })
    expect(rgbToHsl(0, 255, 0).h).toBe(120)
    expect(rgbToHsl(0, 0, 255).h).toBe(240)
    expect(rgbToHsl(255, 255, 0).h).toBe(60)
    expect(rgbToHsl(255, 0, 255).h).toBe(300)
    expect(hslToRgb(360, 100, 50)).toEqual({ r: 255, g: 0, b: 0 })
    expect(hslToRgb(-240, 100, 25)).toEqual({ r: 0, g: 128, b: 0 })
    expect(hslToRgb(60, 100, 50)).toEqual({ r: 255, g: 255, b: 0 })
    expect(hslToRgb(300, 100, 50)).toEqual({ r: 255, g: 0, b: 255 })
    expect(() => hslToRgb(Number.NaN, 0, 0)).toThrow("Invalid color")
    expect(() => hslToRgb(0, 101, 0)).toThrow("Invalid color")
  })

  it("converts all source formats and validates syntax/ranges", () => {
    expect(convertColor("#000", "hex", "hsl")).toBe("hsl(0 0% 0%)")
    expect(convertColor("rgb(0, 255, 0)", "rgb", "hex")).toBe("#00ff00")
    expect(convertColor("hsl(240, 100%, 50%)", "hsl", "rgb")).toBe("rgb(0, 0, 255)")
    expect(convertColor("hsl(60 100% 50%)", "hsl", "hsl")).toBe("hsl(60 100% 50%)")
    expect(() => convertColor("invalid", "hex", "rgb")).toThrow("Invalid color")
    expect(() => convertColor("rgb(x,0,0)", "rgb", "hex")).toThrow("Invalid color")
    expect(() => convertColor("hsl(0 0% -1%)", "hsl", "hex")).toThrow("Invalid color")
    expect(() => convertColor("invalid", "hsl", "hex")).toThrow("Invalid color")
  })
})

describe("JWT helpers", () => {
  it("decodes UTF-8 segments and pretty-prints only valid JSON", () => {
    expect(decodeSegment(Buffer.from("你好").toString("base64url"))).toBe("你好")
    expect(pretty('{"a":1}')).toBe('{\n  "a": 1\n}')
    expect(pretty("not-json")).toBe("not-json")
  })

  it("validates token shape, payload objects, and exp values", () => {
    const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url")
    expect(decodeJwt(`${encode({})}.${encode({})}.sig`, new Date(0))).toEqual({
      header: {},
      payload: {},
      valid: true,
    })
    expect(decodeJwt(`${encode({})}.${encode({ exp: 1 })}.sig`, new Date(1000))).toMatchObject({
      valid: false,
    })
    expect(decodeJwt(`${encode({})}.${encode({ exp: 2 })}.sig`, new Date(1000))).toMatchObject({
      valid: true,
    })
    expect(() => decodeJwt("a.b")).toThrow("Invalid JWT")
    expect(() => decodeJwt(`${encode({})}.${encode(null)}.sig`)).toThrow("Invalid JWT")
    expect(() => decodeJwt(`${encode({})}.${encode({ exp: -1 })}.sig`)).toThrow("Invalid JWT")
    expect(() => decodeJwt(`${encode({})}.%%%.sig`)).toThrow("Invalid JWT")
  })
})

describe("hash library", () => {
  it("matches Node MD5 vectors across block boundaries and Unicode", async () => {
    for (const input of [
      "",
      "hello",
      "a".repeat(55),
      "a".repeat(56),
      "a".repeat(64),
      "你好".repeat(100),
    ]) {
      expect(md5(input)).toBe(createHash("md5").update(input).digest("hex"))
      expect(await hashText(input, "md5")).toBe(createHash("md5").update(input).digest("hex"))
    }
  })

  it("returns all five hashes from hashAll", async () => {
    const result = await hashAll("hello")
    expect(result).toEqual({
      md5: createHash("md5").update("hello").digest("hex"),
      sha1: createHash("sha1").update("hello").digest("hex"),
      sha256: createHash("sha256").update("hello").digest("hex"),
      sha384: createHash("sha384").update("hello").digest("hex"),
      sha512: createHash("sha512").update("hello").digest("hex"),
    })
    expect(await hashText("hello", "sha384")).toBe(result.sha384)
    expect(await hashText("hello", "sha512")).toBe(result.sha512)
  })
})
