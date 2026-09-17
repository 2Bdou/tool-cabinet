import Link from "next/link"
import { cn } from "@/lib/utils"
import type { Tool } from "@/lib/tools"

export function ToolCard({ tool }: { tool: Tool }) {
  return (
    <Link
      href={`/tools/${tool.slug}`}
      className={cn(
        "group relative block min-h-[150px] overflow-hidden rounded-[18px] border border-white/12 bg-white/6 p-[1.2rem] shadow-[0_18px_50px_rgba(0,0,0,0.35)] backdrop-blur-[8px]",
        "transition-[transform,background-color,border-color] duration-200 ease-out",
        "hover:-translate-y-0.5 hover:border-[rgba(122,162,255,0.45)] hover:bg-white/10",
        "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#7aa2ff]"
      )}
    >
      <span className="absolute top-4 right-4 rounded-full border border-white/12 bg-[rgba(110,231,168,0.08)] px-2 py-0.5 text-[11px] tracking-wide text-[#6ee7a8]">
        可用
      </span>
      <div
        aria-hidden
        className="mb-3.5 grid size-[42px] place-items-center rounded-xl border border-white/12 bg-linear-to-br from-[rgba(122,162,255,0.25)] to-[rgba(255,143,107,0.2)] text-lg"
      >
        {tool.icon}
      </div>
      <h2 className="m-0 mb-1.5 text-[1.12rem] font-semibold tracking-wide">
        {tool.name}
      </h2>
      <p className="m-0 text-[0.92rem] leading-[1.55] text-[#9aa6c3]">
        {tool.description}
      </p>
    </Link>
  )
}
