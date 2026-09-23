import Link from "next/link"
import { categoryLabel, getRelatedTools, type Tool } from "@/lib/tools"
import { ToolCard } from "@/components/tool-card"

export function SiteHeader({ compact = false }: { compact?: boolean }) {
  return (
    <header className={compact ? "mb-4" : "mb-4"}>
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div>
          <Link
            href="/"
            className="inline-flex items-center rounded-md border border-white/10 bg-white/4 px-2 py-0.5 text-xs tracking-wide text-[#9aa6c3] hover:text-[#e8ecf7]"
          >
            工坊 · 工具箱
          </Link>
          {compact ? null : (
            <h1 className="mt-2 text-[1.65rem] font-semibold tracking-tight text-pretty sm:text-[1.85rem]">
              常用小工具
            </h1>
          )}
        </div>
        {compact ? null : (
          <p className="max-w-[42ch] text-sm leading-6 text-[#9aa6c3]">
            编码、生成、转换都在浏览器里完成，内容不经过服务器。
          </p>
        )}
      </div>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="mx-auto mb-4 flex w-[min(1120px,calc(100%-1.5rem))] flex-wrap justify-between gap-3 text-xs text-[#9aa6c3]">
      <span>© 工坊 · 本地处理，不上传内容</span>
      <nav className="flex flex-wrap gap-x-2 gap-y-1" aria-label="常用入口">
        <Link href="/tools/uuid" className="hover:text-[#e8ecf7]">
          /uuid
        </Link>
        <span aria-hidden>·</span>
        <Link href="/tools/base64" className="hover:text-[#e8ecf7]">
          /base64
        </Link>
        <span aria-hidden>·</span>
        <Link href="/tools/qrcode" className="hover:text-[#e8ecf7]">
          /qrcode
        </Link>
        <span aria-hidden>·</span>
        <Link href="/tools/json" className="hover:text-[#e8ecf7]">
          /json
        </Link>
      </nav>
    </footer>
  )
}

export function ToolHeading({ tool }: { tool: Tool }) {
  return (
    <div className="mb-4">
      <Link
        href="/"
        className="text-xs text-[#9aa6c3] transition-colors hover:text-[#e8ecf7]"
      >
        ← 返回工具箱
      </Link>
      <div className="mt-2.5 flex items-start gap-2.5">
        <div
          aria-hidden
          className="grid size-9 shrink-0 place-items-center rounded-lg border border-white/10 bg-[rgba(122,162,255,0.16)] text-base"
        >
          {tool.icon}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-pretty">
              {tool.name}
            </h1>
            <span className="rounded-md border border-white/10 bg-white/4 px-1.5 py-0.5 text-[11px] text-[#9aa6c3]">
              {categoryLabel(tool.category)}
            </span>
          </div>
          <p className="mt-1 max-w-[65ch] text-sm leading-6 text-[#9aa6c3]">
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
    <section className="mt-6">
      <h2 className="mb-2 text-xs font-medium tracking-wide text-[#9aa6c3]">
        同类工具
      </h2>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
        {related.map((tool) => (
          <ToolCard key={tool.slug} tool={tool} />
        ))}
      </div>
    </section>
  )
}
