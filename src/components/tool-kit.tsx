import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-xs font-medium text-foreground">{label}</span>
        {hint ? (
          <span className="text-xs text-muted-foreground">{hint}</span>
        ) : null}
      </div>
      {children}
    </div>
  )
}

export function ResultBlock({
  value,
  placeholder = "结果会出现在这里",
  className,
}: {
  value: string
  placeholder?: string
  className?: string
}) {
  return (
    <pre
      className={cn(
        "min-h-20 overflow-x-auto rounded-lg border border-white/10 bg-black/25 px-3 py-2 font-mono text-[13px] leading-5 whitespace-pre-wrap break-all text-foreground/95",
        className
      )}
    >
      {value || <span className="text-muted-foreground">{placeholder}</span>}
    </pre>
  )
}

export function ActionRow({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>
}

export function ToggleChip({
  pressed,
  onPressedChange,
  children,
}: {
  pressed: boolean
  onPressedChange: (next: boolean) => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => onPressedChange(!pressed)}
      className={
        pressed
          ? "h-7 rounded-md border border-[rgba(122,162,255,0.4)] bg-[rgba(122,162,255,0.16)] px-2.5 text-xs text-[#e8ecf7]"
          : "h-7 rounded-md border border-white/10 bg-white/4 px-2.5 text-xs text-[#9aa6c3] hover:border-white/20 hover:text-[#e8ecf7]"
      }
    >
      {children}
    </button>
  )
}

export function StatGrid({
  items,
}: {
  items: { label: string; value: string }[]
}) {
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {items.map((item) => (
        <div
          key={item.label}
          className="rounded-lg border border-white/10 bg-white/4 px-2.5 py-2"
        >
          <dt className="text-xs text-muted-foreground">{item.label}</dt>
          <dd className="mt-1 font-mono text-lg font-semibold tracking-tight">
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
