import { describe, expect, it } from "vitest"
import {
  MAX_TEXT_BYTES,
  base64EncodeInputSchema,
  counterCountInputSchema,
  imageBase64InputSchema,
  passwordGenerateInputSchema,
  qrcodeGenerateInputSchema,
  timestampConvertInputSchema,
  uuidGenerateInputSchema,
} from "../../src/mcp/schemas"

describe("Zod input schemas", () => {
  it("applies documented defaults", () => {
    expect(uuidGenerateInputSchema.parse({})).toEqual({
      count: 1,
      uppercase: false,
      noHyphens: false,
    })
    expect(base64EncodeInputSchema.parse({ input: "x" })).toEqual({ input: "x", urlSafe: false })
    expect(qrcodeGenerateInputSchema.parse({ text: "x" })).toEqual({
      text: "x",
      size: 320,
      margin: 2,
    })
    expect(passwordGenerateInputSchema.parse({})).toEqual({
      length: 16,
      charset: "all",
      excludeSimilar: false,
    })
    expect(timestampConvertInputSchema.parse({ input: 0 })).toEqual({ input: 0, to: "iso" })
  })

  it("rejects non-finite timestamps, empty QR text, and over-limit image strings", () => {
    expect(timestampConvertInputSchema.safeParse({ input: Infinity }).success).toBe(false)
    expect(timestampConvertInputSchema.safeParse({ input: "" }).success).toBe(false)
    expect(qrcodeGenerateInputSchema.safeParse({ text: "x", margin: 17 }).success).toBe(false)
    expect(
      imageBase64InputSchema.safeParse({ dataUrl: "x".repeat(4 * 1024 * 1024 + 1) }).success,
    ).toBe(false)
  })

  it("enforces text size and strict object boundaries", () => {
    expect(counterCountInputSchema.safeParse({ text: "x".repeat(MAX_TEXT_BYTES) }).success).toBe(
      true,
    )
    expect(
      counterCountInputSchema.safeParse({ text: "x".repeat(MAX_TEXT_BYTES + 1) }).success,
    ).toBe(false)
    expect(counterCountInputSchema.safeParse({ text: "ok", unknown: true }).success).toBe(false)
  })
})
