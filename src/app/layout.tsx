import type { ReactNode } from "react"
import type { Metadata } from "next"
import { Geist_Mono, Noto_Sans_SC } from "next/font/google"
import "./globals.css"

const sans = Noto_Sans_SC({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto",
  display: "swap",
})

const mono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
})

export const metadata: Metadata = {
  title: {
    default: "工坊 · 工具箱",
    template: "%s · 工坊",
  },
  description:
    "UUID 生成、Base64 编解码、文字转二维码、哈希、JSON 格式化等常用小工具。全部在浏览器本地完成。",
}

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html
      lang="zh-CN"
      className={`dark ${sans.variable} ${mono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <a
          href="#content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-[#7aa2ff] focus:px-3 focus:py-1.5 focus:text-sm focus:text-[#0b1020]"
        >
          跳到内容
        </a>
        {children}
      </body>
    </html>
  )
}
