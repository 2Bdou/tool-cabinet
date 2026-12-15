import { afterEach, describe, expect, it, vi } from "vitest"
import { downloadQrPng, qrSvgDataUrl } from "../../../src/lib/qrcode"

afterEach(() => vi.unstubAllGlobals())

describe("QR browser helpers", () => {
  it("creates an encoded SVG data URL", () => {
    const url = qrSvgDataUrl("hello")
    expect(url).toMatch(/^data:image\/svg\+xml;charset=utf-8,/)
    expect(decodeURIComponent(url.split(",")[1] ?? "")).toContain("<svg")
  })

  it("draws the loaded image and clicks a download link", () => {
    const fillRect = vi.fn()
    const drawImage = vi.fn()
    const click = vi.fn()
    const context = { fillStyle: "", fillRect, drawImage }
    const canvas = {
      width: 0,
      height: 0,
      getContext: () => context,
      toDataURL: () => "data:image/png;base64,QQ==",
    }
    const link = { href: "", download: "", click }
    const createElement = vi.fn((tag: string) => (tag === "canvas" ? canvas : link))
    vi.stubGlobal("document", { createElement })
    vi.stubGlobal(
      "Image",
      class {
        onload: (() => void) | null = null
        set src(_value: string) {
          this.onload?.()
        }
      },
    )

    downloadQrPng("data:image/png;base64,QQ==", "custom.png")
    expect(canvas).toMatchObject({ width: 320, height: 320 })
    expect(context.fillStyle).toBe("#ffffff")
    expect(fillRect).toHaveBeenCalledWith(0, 0, 320, 320)
    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 0, 0, 320, 320)
    expect(link).toMatchObject({ href: "data:image/png;base64,QQ==", download: "custom.png" })
    expect(click).toHaveBeenCalledOnce()
    downloadQrPng("data:image/png;base64,QQ==")
    expect(link.download).toBe("qrcode.png")
    expect(click).toHaveBeenCalledTimes(2)
  })

  it("safely returns without a 2D context", () => {
    const click = vi.fn()
    const link = { href: "", download: "", click }
    const createElement = vi.fn((tag: string) =>
      tag === "canvas" ? { width: 0, height: 0, getContext: () => null } : link,
    )
    vi.stubGlobal("document", { createElement })
    vi.stubGlobal(
      "Image",
      class {
        onload: (() => void) | null = null
        set src(_value: string) {
          this.onload?.()
        }
      },
    )
    downloadQrPng("data:image/png;base64,QQ==")
    expect(createElement).toHaveBeenCalledWith("canvas")
    expect(click).not.toHaveBeenCalled()
  })
})
