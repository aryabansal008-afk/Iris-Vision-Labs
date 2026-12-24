import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Check, Eye, Sparkles } from "lucide-react";
import type { LandingContent } from "@iris/api-client";
import { AdaptiveIntelligenceVisual, StorySteps } from "@/components/landing-story";
import { TiltCard } from "@/components/tilt-card";

type C = { c: LandingContent };

export function VisionNeed({ c }: C) {
  const s = c.sections[0];
  if (!s) return null;
  return <section id="vision-context" className="vision-need section-editorial" aria-labelledby="vision-context-title">
    <div className="section-rail"><span>{s.number}</span><i /></div>
    <div className="vision-need-main" data-reveal>
      <p className="eyebrow">{s.eyebrow}</p><h2 id="vision-context-title">{s.title}</h2><p>{s.body}</p>
      {s.statistic && <div className="vision-stat">
        <strong className="stat-figure">{s.statistic.value}</strong>
        <div><span>{s.statistic.label}</span><a href={s.statistic.source_url} target="_blank" rel="noreferrer">{s.statistic.source_label} <ArrowUpRight size={13} /></a></div>
        <small>{s.statistic.published}</small>
      </div>}
    </div>
    <div className="vision-side-note" data-reveal><span>{s.statistic?.source_label}</span><div className="fine-line" /><p>{s.aside}</p></div>
  </section>;
}

export function Introducing({ c }: C) {
  const s = c.sections[1];
  if (!s) return null;
  return <section id="about" className="introducing-section section-editorial" aria-labelledby="intro-title">
    <div className="section-rail"><span>{s.number}</span><i /></div>
    <div className="introducing-main">
      <div className="introducing-heading" data-reveal><div><p className="eyebrow">{s.eyebrow}</p><h2 id="intro-title">{s.title}</h2></div><p>{s.body}</p></div>
      <div className="principle-row">{s.bullets?.map((item, i) => <div key={item} data-reveal style={{ ["--d" as string]: i }}><span>0{i + 1}</span><p>{item}</p></div>)}</div>
    </div>
  </section>;
}

export function Walkthrough({ c }: C) {
  return <section id="how-it-works" className="walkthrough-section" aria-labelledby="walkthrough-title">
    <div className="walkthrough-header" data-reveal><div><p className="eyebrow">{c.walkthrough.eyebrow}</p><h2 id="walkthrough-title">{c.walkthrough.title}</h2></div><span>{c.walkthrough.label}</span></div>
    <StorySteps steps={c.walkthrough.steps} />
    <Link href={c.hero.primary_href} className="underlined-action">{c.hero.primary}<ArrowUpRight size={15} /></Link>
  </section>;
}

export function Science({ c }: C) {
  const s = c.sections[2];
  if (!s) return null;
  return <section id="science" className="science-section section-editorial" aria-labelledby="science-title">
    <div className="section-rail"><span>{s.number}</span><i /></div>
    <div className="science-main">
      <div className="science-title-block" data-reveal><p className="eyebrow">{s.eyebrow}</p><h2 id="science-title">{s.title}</h2></div>
      <div className="science-detail" data-reveal><p>{s.body}</p><ul>{s.bullets?.map((item) => <li key={item}><Check size={15} />{item}</li>)}</ul><div className="pilot-tag"><span />{c.hero.status}</div></div>
    </div>
  </section>;
}

export function Intelligence({ c }: C) {
  return <section id="intelligence" className="intelligence-section" aria-labelledby="intelligence-title">
    <AdaptiveIntelligenceVisual />
    <div className="intelligence-copy" data-reveal><p className="eyebrow">{c.intelligence.eyebrow}</p><h2 id="intelligence-title">{c.intelligence.title}</h2><p>{c.intelligence.body}</p><ul>{c.intelligence.capabilities.map((item) => <li key={item}><Sparkles size={15} />{item}</li>)}</ul><span className="availability-tag"><i />{c.intelligence.status}</span></div>
  </section>;
}

export function Access({ c }: C) {
  return <section id="accessibility" className="access-section section-editorial" aria-labelledby="access-title">
    <div className="section-rail"><span>07</span><i /></div>
    <div className="access-main"><div data-reveal><p className="eyebrow">{c.access.eyebrow}</p><h2 id="access-title">{c.access.title}</h2><p>{c.access.body}</p></div>
      <div className="access-list">{c.access.items.map((item, i) => <div key={item.title} data-reveal style={{ ["--d" as string]: i }}><span>{item.title}</span><small>{item.status}</small></div>)}</div></div>
  </section>;
}

export function Insights({ c }: C) {
  return <section id="insights" className="insights-section" aria-labelledby="insights-title">
    <header className="insights-section-head" data-reveal><div><p className="eyebrow">{c.insights_heading.eyebrow}</p><h2 id="insights-title">{c.insights_heading.title}</h2></div><p>{c.insights_heading.description}</p></header>
    <div className="insights-grid">{c.articles.map((article, i) => <div key={article.title} data-reveal style={{ ["--d" as string]: i }}>
      <TiltCard className={`insight-tilt insight-tilt-${i + 1}`} label={article.title} href={article.href}>
        <article className="insight-card"><div className="insight-image"><Image src={article.image} alt={article.image_alt} fill sizes="(max-width: 760px) 90vw, 30vw" /><span>{article.category}</span><ArrowUpRight size={18} /></div>
          <div className="insight-card-copy"><span>{article.source_name} · {article.published}</span><h3>{article.title}</h3><p>{article.summary}</p><span className="read-source">{c.insights_heading.read_label} <ArrowUpRight size={14} /></span></div></article>
      </TiltCard></div>)}</div>
  </section>;
}

export function Trust({ c }: C) {
  return <section id="trust" className="trust-section section-editorial" aria-labelledby="trust-title">
    <div className="section-rail"><span>09</span><i /></div>
    <div className="trust-main"><div className="trust-heading" data-reveal><p className="eyebrow">{c.trust.eyebrow}</p><h2 id="trust-title">{c.trust.title}</h2></div>
      <div className="trust-items">{c.trust.items.map((item, i) => <article key={item.title} data-reveal style={{ ["--d" as string]: i }}><span>0{i + 1}</span><h3>{item.title}</h3><p>{item.body}</p></article>)}</div></div>
  </section>;
}

export function Ecosystem({ c }: C) {
  return <section id="ecosystem" className="ecosystem-section" aria-labelledby="ecosystem-title">
    <div className="ecosystem-head" data-reveal><div><p className="eyebrow">{c.bento.eyebrow}</p><h2 id="ecosystem-title">{c.bento.title}</h2></div><span>10 / THE ECOSYSTEM</span></div>
    <div className="ecosystem-grid">{c.bento.tiles.map((tile, i) => <div key={tile.title} className={`ecosystem-cell ecosystem-cell-${i + 1}`} data-reveal style={{ ["--d" as string]: i }}>
      <TiltCard className={`ecosystem-tilt ecosystem-tile-${i + 1}`} label={tile.title} href={tile.href}>
        <article className="ecosystem-tile"><span className="tile-index">0{i + 1}</span><span className="tile-status">{tile.status}</span><div><h3>{tile.title}</h3><p>{tile.body}</p></div><ArrowUpRight size={17} /></article>
      </TiltCard></div>)}</div>
  </section>;
}

export function FinalInvitation({ c }: C) {
  return <section className="final-invitation" aria-labelledby="final-title" data-reveal>
    <div className="final-invitation-mark"><Eye size={22} /></div>
    <div><p className="eyebrow">{c.final.eyebrow}</p><h2 id="final-title">{c.final.title}</h2><p>{c.final.body}</p></div>
    <Link href={c.final.action_href} className="iris-button">{c.final.action}<ArrowUpRight size={16} /></Link>
  </section>;
}
