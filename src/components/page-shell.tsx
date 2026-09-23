import type { ReactNode } from "react"

export function PageShell({
  children,
  className = "",
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <main
      id="content"
      className={`mx-auto w-[min(1120px,calc(100%-1.5rem))] flex-1 py-6 sm:py-8 ${className}`}
    >
      {children}
    </main>
  )
}
