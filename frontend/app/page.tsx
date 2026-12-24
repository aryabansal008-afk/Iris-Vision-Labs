import { getHomeContent } from "@/lib/content.server";
import { EyeHero } from "@/components/landing/eye-hero";
import { RevealObserver } from "@/components/landing/reveal-observer";
import { Access, Ecosystem, FinalInvitation, Insights, Intelligence, Introducing, Science, Trust, VisionNeed, Walkthrough } from "@/components/landing/sections";
import { SiteFooter } from "@/components/site-footer";
import "./landing.css";

// Server-rendered with interval revalidation: no client loading state, no waiting on a cold API.
export const revalidate = 300;

export default async function HomePage() {
  const result = await getHomeContent();
  const c = result.data.landing;
  return <main className="landing-page">
    <RevealObserver />
    <EyeHero content={c} />
    <div className="landing-shell">
      {result.source === "snapshot" && <p className="content-freshness-notice" role="status">Saved public content · {new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(result.generatedAt))}. Screening and account features require the live service.</p>}
      <VisionNeed c={c} />
      <Introducing c={c} />
      <Walkthrough c={c} />
      <Science c={c} />
      <Intelligence c={c} />
      <Access c={c} />
      <Insights c={c} />
      <Trust c={c} />
      <Ecosystem c={c} />
      <FinalInvitation c={c} />
      <SiteFooter content={result.data} />
    </div>
  </main>;
}
