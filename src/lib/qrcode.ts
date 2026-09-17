import { renderSVG } from "uqr"

export function qrSvgDataUrl(text: string) {
  const svg = renderSVG(text, {
    border: 2,
    ecc: "M",
    pixelSize: 8,
    whiteColor: "#ffffff",
    blackColor: "#0b1020",
  })
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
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
