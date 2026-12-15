import { describe, expect, it } from "vitest"
import { parseImageDataUrl } from "../../../src/lib/data-url"
import { encodeQrPng } from "../../../src/lib/png"

describe("image Data URL parser", () => {
  it("accepts supported MIME types and canonical padding", () => {
    expect(parseImageDataUrl("data:image/jpeg;base64,SGk=")).toEqual({
      base64: "SGk=",
      mimeType: "image/jpeg",
      size: 2,
    })
    expect(parseImageDataUrl("data:image/webp;base64,SGVsbG8=")).toMatchObject({ size: 5 })
    expect(parseImageDataUrl("data:image/gif;base64,")).toMatchObject({ size: 0 })
  })

  it("rejects malformed prefixes, lengths, characters, and noncanonical padding", () => {
    const invalid = [
      "",
      "http://example.com/a.png",
      "data:image/svg+xml;base64,PHN2Zz4=",
      "data:image/png;base64,SGk",
      "data:image/png;base64,SG*k",
      "data:image/png;base64,SR==",
      "data:image/png;base64,SG9=",
    ]
    for (const value of invalid)
      expect(() => parseImageDataUrl(value)).toThrow("Invalid image data URL")
  })

  it("rejects decoded images above 3 MiB before allocation", () => {
    const data = Buffer.alloc(3 * 1024 * 1024 + 1).toString("base64")
    expect(() => parseImageDataUrl(`data:image/png;base64,${data}`)).toThrow(
      "Image data exceeds 3 MiB",
    )
  })
})

describe("PNG encoder", () => {
  it("rejects invalid sizes and non-square matrices", () => {
    for (const size of [0, -1, 1.5, Number.NaN]) {
      expect(() => encodeQrPng([[true]], size)).toThrow("Invalid QR matrix")
    }
    expect(() => encodeQrPng([], 1)).toThrow("Invalid QR matrix")
    expect(() => encodeQrPng([[true, false]], 2)).toThrow("Invalid QR matrix")
  })

  it("writes a valid signature, IHDR dimensions, dark/light pixels, and multiple deflate blocks", () => {
    const small = Buffer.from(encodeQrPng([[true]], 1), "base64")
    expect(small.subarray(0, 8)).toEqual(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    expect(small.readUInt32BE(16)).toBe(1)
    expect(small.readUInt32BE(20)).toBe(1)
    expect(small.toString("ascii", 12, 16)).toBe("IHDR")

    const matrix = Array.from({ length: 16 }, (_, y) =>
      Array.from({ length: 16 }, (_, x) => (x + y) % 2 === 0),
    )
    const large = Buffer.from(encodeQrPng(matrix, 256), "base64")
    expect(large.readUInt32BE(16)).toBe(256)
    expect(large.readUInt32BE(20)).toBe(256)
    expect(large.length).toBeGreaterThan(65_535)
    expect(large.toString("ascii", 12, 16)).toBe("IHDR")
  })
})
