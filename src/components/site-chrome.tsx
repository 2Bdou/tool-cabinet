import Link from "next/link"
import { categoryLabel, getRelatedTools, type Tool } from "@/lib/tools"
import { ToolCard } from "@/components/tool-card"

export function SiteHeader({ compact = false }: { compact?: boolean }) {
  return (
    <header className={compact ? "mb-6" : "mb-8"}>
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/4 px-2.5 py-1 text-[13px] tracking-wide text-[#9aa6c3] hover:text-[#e8ecf7]"
      >
        工坊 · 工具箱
      </Link>
      {compact ? null : (
        <>
          <h1 className="mt-3.5 mb-2 text-[clamp(1.8rem,4vw,2.4rem)] font-bold tracking-wide">
            常用小工具
          </h1>
          <p className="m-0 text-base leading-relaxed text-[#9aa6c3]">
            编码、生成、转换都在浏览器里完成，内容不经过服务器。点一张卡片就能用。
          </p>
        </>
      )}
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="mx-auto mb-6 flex w-[min(1080px,calc(100%-2rem))] flex-wrap justify-between gap-4 text-[13px] text-[#9aa6c3]">
      <span>© 工坊 · 本地处理，不上传内容</span>
      <span className="flex flex-wrap gap-x-2 gap-y-1">
        <Link href="/tools/uuid" className="hover:text-[#e8ecf7]">
          /uuid
        </Link>
        <span>·</span>
        <Link href="/tools/base64" className="hover:text-[#e8ecf7]">
          /base64
        </Link>
        <span>·</span>
        <Link href="/tools/qrcode" className="hover:text-[#e8ecf7]">
          /qrcode
        </Link>
        <span>·</span>
        <Link href="/tools/json" className="hover:text-[#e8ecf7]">
          /json
        </Link>
      </span>
    </footer>
  )
}

export function ToolHeading({ tool }: { tool: Tool }) {
  return (
    <div className="mb-6">
      <Link
        href="/"
        className="text-sm text-[#9aa6c3] transition-colors hover:text-[#e8ecf7]"
      >
        ← 返回工具箱
      </Link>
      <div className="mt-4 flex items-start gap-3">
        <div
          aria-hidden
          className="grid size-12 shrink-0 place-items-center rounded-xl border border-white/12 bg-linear-to-br from-[rgba(122,162,255,0.25)] to-[rgba(255,143,107,0.2)] text-xl"
        >
          {tool.icon}
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-wide sm:text-[1.75rem]">
              {tool.name}
            </h1>
            <span className="rounded-full border border-white/12 bg-white/4 px-2 py-0.5 text-xs text-[#9aa6c3]">
              {categoryLabel(tool.category)}
            </span>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-[#9aa6c3] sm:text-base">
            {tool.description}
          </p>
        </div>
      </div>
    </div>
  )
}

export function RelatedTools({ slug }: { slug: string }) {
  const related = getRelatedTools(slug)
  if (related.length === 0) return null

  return (
    <section className="mt-10">
      <h2 className="mb-4 text-sm font-medium tracking-wide text-[#9aa6c3]">
        同类工具
      </h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {related.map((tool) => (
          <ToolCard key={tool.slug} tool={tool} />
        ))}
      </div>
    </section>
  )
}
