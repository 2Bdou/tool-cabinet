import { HomeGallery } from "@/components/home-gallery"
import { PageShell } from "@/components/page-shell"
import { SiteFooter, SiteHeader } from "@/components/site-chrome"

export default function Home() {
  return (
    <>
      <PageShell>
        <SiteHeader />
        <HomeGallery />
      </PageShell>
      <SiteFooter />
    </>
  )
}
