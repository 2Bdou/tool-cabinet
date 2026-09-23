import Link from "next/link"
import { PageShell } from "@/components/page-shell"
import { SiteFooter } from "@/components/site-chrome"

export default function NotFound() {
  return (
    <>
      <PageShell className="flex flex-col justify-center">
        <p className="text-xs text-[#9aa6c3]">404</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          这个工具还不存在
        </h1>
        <p className="mt-2 max-w-[42ch] text-sm leading-6 text-[#9aa6c3]">
          也许写错了地址，或者还在施工。回首页看看已经开放的卡片。
        </p>
        <Link
          href="/"
          className="mt-4 inline-flex w-fit rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-sm hover:border-[rgba(122,162,255,0.4)]"
        >
          返回工具箱
        </Link>
      </PageShell>
      <SiteFooter />
    </>
  )
}
