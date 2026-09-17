import Link from "next/link"
import { SiteFooter } from "@/components/site-chrome"

export default function NotFound() {
  return (
    <>
      <main className="mx-auto flex w-[min(1080px,calc(100%-2rem))] flex-1 flex-col justify-center py-20">
        <p className="text-sm text-[#9aa6c3]">404</p>
        <h1 className="mt-2 text-3xl font-bold">这个工具还不存在</h1>
        <p className="mt-3 max-w-md text-[#9aa6c3]">
          也许写错了地址，或者还在施工。回首页看看已经开放的卡片。
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex w-fit rounded-full border border-white/12 bg-white/6 px-4 py-2 text-sm hover:border-[rgba(122,162,255,0.45)]"
        >
          返回工具箱
        </Link>
      </main>
      <SiteFooter />
    </>
  )
}
