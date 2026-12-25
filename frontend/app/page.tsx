import { getHomeContent } from "@/lib/content.server";
import { Hero } from "@/components/landing/hero";
import { RevealObserver } from "@/components/landing/reveal-observer";
import { Access, Ecosystem, FinalInvitation, Insights, Intelligence, Introducing, Science, Trust, VisionNeed, Walkthrough } from "@/components/landing/sections";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

// Server-rendered with interval revalidation: no client loading state, no waiting on a cold API.
export const revalidate = 300;

export default async function HomePage() {
  const result = await getHomeContent();
  const c = result.data.landing;
  return <>
    <a href="#main" className="skip-link">Skip to content</a>
    <SiteHeader content={c.nav} />
    <main id="main" className="landing-page">
      <RevealObserver />
      {result.source === "snapshot" && <div className="container"><p className="content-freshness-notice" role="status">Saved public content · {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(result.generatedAt))}. Screening and account features require the live service.</p></div>}
      <Hero content={c} />
      <VisionNeed c={c} />
      <Introducing c={c} />
      <Walkthrough c={c} />
      <Science c={c} />
      <Insights c={c} />
      <Intelligence c={c} />
      <Access c={c} />
      <Trust c={c} />
      <Ecosystem c={c} />
      <FinalInvitation c={c} />
    </main>
    <SiteFooter content={result.data} />
  </>;
}
