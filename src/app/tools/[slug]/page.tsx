import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { RelatedTools, SiteFooter, ToolHeading } from "@/components/site-chrome"
import { ToolBody } from "@/components/tools/tool-body"
import { getTool, tools } from "@/lib/tools"

export function generateStaticParams() {
  return tools.map((tool) => ({ slug: tool.slug }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const tool = getTool(slug)
  if (!tool) {
    return { title: "未找到工具" }
  }
  return {
    title: tool.name,
    description: tool.description,
  }
}

export default async function ToolPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const tool = getTool(slug)
  if (!tool) notFound()

  return (
    <>
      <main className="mx-auto w-[min(1080px,calc(100%-2rem))] flex-1 py-10">
        <ToolHeading tool={tool} />
        <ToolBody slug={tool.slug} />
        <RelatedTools slug={tool.slug} />
      </main>
      <SiteFooter />
    </>
  )
}
