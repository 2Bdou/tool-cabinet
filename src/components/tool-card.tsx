import Link from "next/link"
import { cn } from "@/lib/utils"
import type { Tool } from "@/lib/tools"

export function ToolCard({ tool }: { tool: Tool }) {
  return (
    <Link
      href={`/tools/${tool.slug}`}
      className={cn(
        "group flex items-start gap-2.5 rounded-[14px] border border-white/10 bg-white/5 px-3 py-2.5",
        "shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]",
        "transition-[transform,background-color,border-color] duration-200 ease-out",
        "hover:-translate-y-px hover:border-[rgba(122,162,255,0.4)] hover:bg-white/8",
        "active:translate-y-px",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#7aa2ff]"
      )}
    >
      <div
        aria-hidden
        className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-[rgba(122,162,255,0.16)] text-sm"
      >
        {tool.icon}
      </div>
      <div className="min-w-0">
        <h2 className="m-0 text-[0.95rem] font-semibold tracking-tight text-pretty">
          {tool.name}
        </h2>
        <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-5 text-[#9aa6c3]">
          {tool.description}
        </p>
      </div>
    </Link>
  )
}
