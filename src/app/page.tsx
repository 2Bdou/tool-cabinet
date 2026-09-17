import { HomeGallery } from "@/components/home-gallery"
import { SiteFooter, SiteHeader } from "@/components/site-chrome"

export default function Home() {
  return (
    <>
      <main className="mx-auto w-[min(1080px,calc(100%-2rem))] flex-1 py-14">
        <SiteHeader />
        <HomeGallery />
      </main>
      <SiteFooter />
    </>
  )
}
