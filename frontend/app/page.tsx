"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUpRight, Check, Eye, LockKeyhole, Sparkles } from "lucide-react";
import { BackendStatus } from "@/components/backend-status";
import { AdaptiveIntelligenceVisual, AnimatedCounter, StorySteps } from "@/components/landing-story";
import { MotionText } from "@/components/motion-text";
import { SiteFooter } from "@/components/site-footer";
import { SiteNavigation } from "@/components/site-navigation";
import { TiltCard } from "@/components/tilt-card";
import { ErrorState, LoadingState } from "@/components/ui-states";
import { fetchHomeContent, type HomeContent, type LandingContent } from "@iris/api-client";
import { loadHomeSnapshot } from "@/lib/public-content-snapshot";

const ParticleIris = dynamic(() => import("@/components/iris-particle-hero").then((module) => module.IrisParticleHero), { ssr: false, loading: () => <div className="iris-artwork iris-artwork-loading" aria-hidden="true"><div className="iris-artwork-fallback"><span /></div></div> });
type State = { kind: "loading" } | { kind: "ready"; data: HomeContent; freshness: "live" } | { kind: "ready"; data: HomeContent; freshness: "snapshot"; generatedAt: string } | { kind: "failed" };

export default function HomePage() {
  const [state, setState] = useState<State>({ kind: "loading" });
  const load = useCallback((isActive: () => boolean = () => true) => {
    setState({ kind: "loading" });
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5_000);
    fetchHomeContent({ signal: controller.signal }).then((data) => {
      if (isActive()) setState({ kind: "ready", data, freshness: "live" });
    }).catch(async () => {
      if (!isActive()) return;
      try {
        const snapshot = await loadHomeSnapshot();
        if (isActive()) setState({ kind: "ready", data: snapshot.home, freshness: "snapshot", generatedAt: snapshot.metadata.generated_at });
      } catch {
        if (isActive()) setState({ kind: "failed" });
      }
    }).finally(() => window.clearTimeout(timeout));
  }, []);
  useEffect(() => { let active = true; load(() => active); return () => { active = false; }; }, [load]);
  if (state.kind === "loading") return <main className="home-loading"><LoadingState label="Loading IRIS content" /></main>;
  if (state.kind === "failed") return <main className="home-loading"><ErrorState title="IRIS content is unavailable" description="The public content service and its saved snapshot could not be reached." action={<button className="iris-button" onClick={() => load()}>Retry</button>} /><BackendStatus /></main>;
  return <Landing data={state.data} generatedAt={state.freshness === "snapshot" ? state.generatedAt : null} />;
}

function Landing({ data, generatedAt }: { data: HomeContent; generatedAt: string | null }) {
  const c: LandingContent = data.landing;
  return <main className="landing-page">
    <div className="landing-shell">
      {generatedAt && <p className="content-freshness-notice" role="status">Saved public content · {new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(generatedAt))}. Reconnect for the latest version. Screening and account features require a live service.</p>}
      <SiteNavigation content={c.nav} />
      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="landing-hero-copy"><span className="eyebrow"><i />{c.hero.eyebrow}</span>
          <h1 id="landing-title"><MotionText text={c.hero.headline} /></h1>
          <p className="landing-hero-summary">{c.hero.summary}</p>
          <div className="landing-actions"><Link href={c.hero.primary_href} className="iris-button">{c.hero.primary}<ArrowUpRight size={17} /></Link><a href={c.hero.secondary_href} className="landing-text-link">{c.hero.secondary}<ArrowDown size={15} /></a></div>
          <p className="landing-limit"><LockKeyhole size={14} />{c.hero.limitation}</p>
        </div>
        <div className="landing-hero-art"><ParticleIris /><div className="hero-orbit-label"><span>{c.hero.eyebrow}</span><span>{c.hero.caption}</span></div></div>
        <div className="hero-bottomline"><span>{c.hero.status}</span><a href="#vision-context" aria-label={c.hero.secondary}><ArrowDown size={16} /></a></div>
      </section>

      <section id="vision-context" className="vision-need section-editorial" aria-labelledby="vision-context-title">
        <div className="section-rail"><span>{c.sections[0]?.number}</span><i /></div><div className="vision-need-main">
          <p className="eyebrow">{c.sections[0]?.eyebrow}</p><h2 id="vision-context-title">{c.sections[0]?.title}</h2><p>{c.sections[0]?.body}</p>
          {c.sections[0]?.statistic && <div className="vision-stat"><AnimatedCounter value={c.sections[0].statistic.value} label={c.sections[0].statistic.label}/><div><span>{c.sections[0].statistic.label}</span><a href={c.sections[0].statistic.source_url} target="_blank" rel="noreferrer">{c.sections[0].statistic.source_label} <ArrowUpRight size={13} /></a></div><small>{c.sections[0].statistic.published}</small></div>}
        </div><div className="vision-side-note"><span>{c.sections[0]?.statistic?.source_label}</span><div className="fine-line"/><p>{c.sections[0]?.aside}</p></div>
      </section>

      <section id="about" className="introducing-section section-editorial" aria-labelledby="intro-title">
        <div className="section-rail"><span>{c.sections[1]?.number}</span><i /></div><div className="introducing-main">
          <div className="introducing-heading"><div><p className="eyebrow">{c.sections[1]?.eyebrow}</p><h2 id="intro-title">{c.sections[1]?.title}</h2></div><p>{c.sections[1]?.body}</p></div>
          <div className="principle-row">{c.sections[1]?.bullets?.map((item, i) => <div key={item}><span>0{i + 1}</span><p>{item}</p></div>)}</div>
        </div>
      </section>

      <section id="how-it-works" className="walkthrough-section" aria-labelledby="walkthrough-title">
        <div className="walkthrough-header"><div><p className="eyebrow">{c.walkthrough.eyebrow}</p><h2 id="walkthrough-title">{c.walkthrough.title}</h2></div><span>{c.walkthrough.label}</span></div>
        <StorySteps steps={c.walkthrough.steps}/>
        <Link href={c.hero.primary_href} className="underlined-action">{c.hero.primary}<ArrowUpRight size={15} /></Link>
      </section>

      <section id="science" className="science-section section-editorial" aria-labelledby="science-title">
        <div className="section-rail"><span>{c.sections[2]?.number}</span><i /></div><div className="science-main"><div className="science-title-block"><p className="eyebrow">{c.sections[2]?.eyebrow}</p><h2 id="science-title">{c.sections[2]?.title}</h2></div><div className="science-detail"><p>{c.sections[2]?.body}</p><ul>{c.sections[2]?.bullets?.map((item) => <li key={item}><Check size={15} />{item}</li>)}</ul><div className="pilot-tag"><span />{c.hero.status}</div></div></div>
      </section>

      <section id="intelligence" className="intelligence-section" aria-labelledby="intelligence-title">
        <AdaptiveIntelligenceVisual /><div className="intelligence-copy"><p className="eyebrow">{c.intelligence.eyebrow}</p><h2 id="intelligence-title">{c.intelligence.title}</h2><p>{c.intelligence.body}</p><ul>{c.intelligence.capabilities.map((item) => <li key={item}><Sparkles size={15}/>{item}</li>)}</ul><span className="availability-tag"><i/>{c.intelligence.status}</span></div>
      </section>

      <section id="accessibility" className="access-section section-editorial" aria-labelledby="access-title">
        <div className="section-rail"><span>07</span><i /></div><div className="access-main"><div><p className="eyebrow">{c.access.eyebrow}</p><h2 id="access-title">{c.access.title}</h2><p>{c.access.body}</p></div><div className="access-list">{c.access.items.map((item) => <div key={item.title}><span>{item.title}</span><small>{item.status}</small></div>)}</div></div>
      </section>

      <section id="insights" className="insights-section" aria-labelledby="insights-title"><header className="insights-section-head"><div><p className="eyebrow">{c.insights_heading.eyebrow}</p><h2 id="insights-title">{c.insights_heading.title}</h2></div><p>{c.insights_heading.description}</p></header>
        <div className="insights-grid">{c.articles.map((article, i) => <TiltCard className={`insight-tilt insight-tilt-${i + 1}`} key={article.title} label={article.title} href={article.href}><article className="insight-card"><div className="insight-image"><Image src={article.image} alt={article.image_alt} fill sizes="(max-width: 760px) 90vw, 30vw" /><span>{article.category}</span><ArrowUpRight size={18} /></div><div className="insight-card-copy"><span>{article.source_name} · {article.published}</span><h3>{article.title}</h3><p>{article.summary}</p><span className="read-source">{c.insights_heading.read_label} <ArrowUpRight size={14}/></span></div></article></TiltCard>)}</div>
      </section>

      <section id="trust" className="trust-section section-editorial" aria-labelledby="trust-title"><div className="section-rail"><span>09</span><i /></div><div className="trust-main"><div className="trust-heading"><p className="eyebrow">{c.trust.eyebrow}</p><h2 id="trust-title">{c.trust.title}</h2></div><div className="trust-items">{c.trust.items.map((item, i) => <article key={item.title}><span>0{i + 1}</span><h3>{item.title}</h3><p>{item.body}</p></article>)}</div></div></section>

      <section id="ecosystem" className="ecosystem-section" aria-labelledby="ecosystem-title"><div className="ecosystem-head"><div><p className="eyebrow">{c.bento.eyebrow}</p><h2 id="ecosystem-title">{c.bento.title}</h2></div><span>10 / THE ECOSYSTEM</span></div><div className="ecosystem-grid">{c.bento.tiles.map((tile, i) => <TiltCard key={tile.title} className={`ecosystem-tilt ecosystem-tile-${i + 1}`} label={tile.title} href={tile.href}><article className="ecosystem-tile"><span className="tile-index">0{i + 1}</span><span className="tile-status">{tile.status}</span><div><h3>{tile.title}</h3><p>{tile.body}</p></div><ArrowUpRight size={17}/></article></TiltCard>)}</div></section>

      <section className="final-invitation" aria-labelledby="final-title"><div className="final-invitation-mark"><Eye size={22}/></div><div><p className="eyebrow">{c.final.eyebrow}</p><h2 id="final-title">{c.final.title}</h2><p>{c.final.body}</p></div><Link href={c.final.action_href} className="iris-button">{c.final.action}<ArrowUpRight size={16}/></Link></section>
      <SiteFooter content={data} />
    </div>
  </main>;
}
