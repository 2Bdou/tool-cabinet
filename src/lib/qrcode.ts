import { encode, renderSVG } from "uqr"
import { encodeQrPng } from "./png"

export function qrSvg(text: string, size = 320, margin = 2): string {
  return renderSVG(text, {
    border: margin,
    ecc: "M",
    pixelSize: Math.max(1, Math.round(size / 33)),
    whiteColor: "#ffffff",
    blackColor: "#0b1020",
  })
}

export function qrSvgDataUrl(text: string) {
  const svg = qrSvg(text, 264, 2)
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export function qrPngBase64(text: string, size = 320, margin = 2): string {
  const matrix = encode(text, { border: margin, ecc: "M" })
  return encodeQrPng(matrix.data, size)
}

export function downloadQrPng(dataUrl: string, filename = "qrcode.png") {
  const image = new Image()
  image.onload = () => {
    const canvas = document.createElement("canvas")
    canvas.width = 320
    canvas.height = 320
    const context = canvas.getContext("2d")
    if (!context) return
    context.fillStyle = "#ffffff"
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    const link = document.createElement("a")
    link.href = canvas.toDataURL("image/png")
    link.download = filename
    link.click()
  }
  image.src = dataUrl
}
