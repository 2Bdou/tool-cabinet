"use client"

import { useMemo, useState } from "react"
import { SearchIcon } from "lucide-react"
import { ToolCard } from "@/components/tool-card"
import { Input } from "@/components/ui/input"
import { CATEGORIES, tools, type ToolCategory } from "@/lib/tools"

export function HomeGallery() {
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState<ToolCategory | "all">("all")

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return tools.filter((tool) => {
      const inCategory = category === "all" || tool.category === category
      if (!inCategory) return false
      if (!q) return true
      return (
        tool.name.toLowerCase().includes(q) ||
        tool.description.toLowerCase().includes(q) ||
        tool.slug.toLowerCase().includes(q)
      )
    })
  }, [query, category])

  return (
    <div>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜索 UUID、Base64、二维码…"
            className="h-10 rounded-xl border-white/12 bg-white/6 pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((item) => {
            const active = category === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCategory(item.id)}
                className={
                  active
                    ? "rounded-full border border-[rgba(122,162,255,0.45)] bg-[rgba(122,162,255,0.16)] px-3 py-1.5 text-sm text-[#e8ecf7]"
                    : "rounded-full border border-white/12 bg-white/4 px-3 py-1.5 text-sm text-[#9aa6c3] hover:border-white/20 hover:text-[#e8ecf7]"
                }
              >
                {item.name}
              </button>
            )
          })}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-8 rounded-[18px] border border-dashed border-white/12 bg-white/4 px-6 py-16 text-center">
          <p className="text-base font-medium">没有找到匹配的工具</p>
          <p className="mt-2 text-sm text-muted-foreground">
            换个关键词，或者点「全部」再看看。
          </p>
        </div>
      ) : (
        <section
          aria-label="工具入口"
          className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {filtered.map((tool) => (
            <ToolCard key={tool.slug} tool={tool} />
          ))}
        </section>
      )}
    </div>
  )
}
