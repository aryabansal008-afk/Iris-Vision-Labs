import { CountUp } from "./count-up";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import type { LandingContent } from "@iris/api-client";
import { SectionHeader } from "@/components/site/section-header";

type C = { c: LandingContent };

const internal = (href: string) => (href === "/scan" ? "/assess" : href.startsWith("#") ? `/${href}` : href);

function statusTone(status: string) {
  const s = status.toLowerCase();
  if (s.includes("not available") || s.includes("not connected") || s.includes("future")) return "badge";
  if (s.includes("available") || s.includes("connected")) return "badge badge-accent";
  return "badge badge-info";
}

/** 01 · The need: one figure, its source, and the reminder that care remains essential. */
export function VisionNeed({ c }: C) {
  const s = c.sections[0];
  if (!s) return null;
  return <section id="vision-context" className="section" aria-labelledby="vision-context-title">
    <div className="container split">
      <div data-reveal>
        <p className="eyebrow"><span className="index">{s.number}</span><span className="rule" aria-hidden="true" />{s.eyebrow}</p>
        <h2 id="vision-context-title" className="display split-title">{s.title}</h2>
        <p className="lead">{s.body}</p>
      </div>
      {s.statistic && <figure className="stat-figure-block" data-reveal style={{ ["--d" as string]: 1 }}>
        <CountUp className="stat-figure numeric" value={s.statistic.value} />
        <figcaption>
          <p className="stat-label">{s.statistic.label}</p>
          <a className="link-arrow" href={s.statistic.source_url} target="_blank" rel="noreferrer">{s.statistic.source_label}<ArrowUpRight size={14} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a>
          <span className="t-meta">Published {s.statistic.published}</span>
        </figcaption>
        {s.aside && <blockquote className="stat-aside">{s.aside}</blockquote>}
      </figure>}
    </div>
  </section>;
}

/** 02 · What IRIS is, as three principles. */
export function Introducing({ c }: C) {
  const s = c.sections[1];
  if (!s) return null;
  return <section id="about" className="section" aria-labelledby="intro-title">
    <div className="container">
      <div className="split split-header" data-reveal>
        <div>
          <p className="eyebrow"><span className="index">{s.number}</span><span className="rule" aria-hidden="true" />{s.eyebrow}</p>
          <h2 id="intro-title" className="display split-title">{s.title}</h2>
        </div>
        <p className="lead">{s.body}</p>
      </div>
      <ol className="principles">{s.bullets?.map((item, i) => <li key={item} data-reveal style={{ ["--d" as string]: i }}><span className="card-index">0{i + 1}</span><p>{item}</p></li>)}</ol>
    </div>
  </section>;
}

/** How it works: four steps in sequence beside a photograph of the tools the test replaces. */
export function Walkthrough({ c }: C) {
  return <section id="how-it-works" className="section section-ice" aria-labelledby="walkthrough-title">
    <div className="container">
      <SectionHeader id="walkthrough-title" label={c.walkthrough.eyebrow} title={c.walkthrough.title} aside={c.walkthrough.label} />
      <div className="walkthrough">
        <figure className="media media-4x5 walkthrough-media" data-reveal>
          <Image src="/images/iris-exam-editorial.jpg" alt="A trial lens frame and lenses on a white surface in soft daylight" fill sizes="(max-width: 900px) 92vw, 34vw" />
        </figure>
        <ol className="steps">
          {c.walkthrough.steps.map((step, i) => <li key={step.number} className="step" data-reveal style={{ ["--d" as string]: i }}>
            <span className="card-index">{step.number}</span>
            <h3 className="t-title">{step.title}</h3>
            <p className="t-body">{step.body}</p>
          </li>)}
        </ol>
      </div>
      <div className="walkthrough-foot" data-reveal><Link href={internal(c.hero.primary_href)} className="btn btn-primary">{c.hero.primary}<ArrowUpRight size={16} aria-hidden="true" /></Link><span className="t-small">{c.hero.limitation}</span></div>
    </div>
  </section>;
}

/** The measurement method as a specification: what is controlled, and what is never claimed. */
const SPECIFICATION: Array<[string, string]> = [
  ["Optotype", "Tumbling E on a 5 × 5 grid, drawn as vector geometry"],
  ["Sizing", "From your measured screen width and viewing distance"],
  ["Response", "Four-alternative forced choice; arrow keys or buttons"],
  ["Threshold", "2-down / 1-up staircase in 0.1 logMAR steps"],
  ["Scoring", "On the IRIS service, from recorded answers only"],
];

export function Science({ c }: C) {
  const s = c.sections[2];
  if (!s) return null;
  return <section id="science" className="section" aria-labelledby="science-title">
    <div className="container split">
      <div data-reveal>
        <p className="eyebrow"><span className="index">{s.number}</span><span className="rule" aria-hidden="true" />{s.eyebrow}</p>
        <h2 id="science-title" className="display split-title">{s.title}</h2>
        <p className="lead">{s.body}</p>
        <ul className="list-plain science-limits">{s.bullets?.map((item) => <li key={item}><Check size={16} aria-hidden="true" />{item}</li>)}</ul>
      </div>
      <div className="spec card" data-reveal style={{ ["--d" as string]: 1 }}>
        <div className="card-head"><p className="t-label">Method</p><span className="badge badge-dot">{c.hero.status.split("·")[0]?.trim()}</span></div>
        <dl className="spec-list">{SPECIFICATION.map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}</dl>
        <p className="t-small spec-foot">Every result carries its reliability and the clinical validation status: not validated.</p>
      </div>
    </div>
  </section>;
}

export function Intelligence({ c }: C) {
  return <section id="intelligence" className="section" aria-labelledby="intelligence-title">
    <div className="container split">
      <div data-reveal>
        <p className="eyebrow">{c.intelligence.eyebrow}</p>
        <h2 id="intelligence-title" className="display split-title">{c.intelligence.title}</h2>
        <p className="lead">{c.intelligence.body}</p>
      </div>
      <div data-reveal style={{ ["--d" as string]: 1 }}>
        <ul className="rule-list capability-list">{c.intelligence.capabilities.map((item, i) => <li key={item}><span className="card-index">0{i + 1}</span><span>{item}</span></li>)}</ul>
        <p className="capability-status"><span className={statusTone(c.intelligence.status)}>{c.intelligence.status}</span></p>
      </div>
    </div>
  </section>;
}

export function Access({ c }: C) {
  return <section id="accessibility" className="section" aria-labelledby="access-title">
    <div className="container split">
      <div data-reveal>
        <p className="eyebrow">{c.access.eyebrow}</p>
        <h2 id="access-title" className="display split-title">{c.access.title}</h2>
        <p className="lead">{c.access.body}</p>
      </div>
      <ul className="rule-list" data-reveal style={{ ["--d" as string]: 1 }}>{c.access.items.map((item) => <li key={item.title}><span className="t-subtitle">{item.title}</span><span className={statusTone(item.status)}>{item.status}</span></li>)}</ul>
    </div>
  </section>;
}

/** Source previews: one card style, one image ratio, clear attribution and an external-link marker. */
export function Insights({ c }: C) {
  return <section id="insights" className="section section-ice" aria-labelledby="insights-title">
    <div className="container">
      <SectionHeader id="insights-title" label={c.insights_heading.eyebrow} title={c.insights_heading.title} aside={c.insights_heading.description} />
      <div className="source-grid">{c.articles.map((article, i) => <a key={article.title} className="card card-link source-card insight-card" href={article.href} target="_blank" rel="noreferrer" data-reveal style={{ ["--d" as string]: i }}>
        <div className="media media-3x2 source-media">
          <Image src={article.image} alt={article.image_alt} fill sizes="(max-width: 760px) 92vw, (max-width: 1100px) 46vw, 30vw" />
          <span className="badge badge-solid source-category">{article.category}</span>
        </div>
        <div className="source-body">
          <p className="t-meta">{article.source_name} · {article.published}</p>
          <h3 className="t-title">{article.title}</h3>
          <p className="t-body">{article.summary}</p>
          <span className="source-open">{c.insights_heading.read_label}<ArrowUpRight size={15} aria-hidden="true" /><span className="sr-only"> on {article.source_name} (opens in a new tab)</span></span>
        </div>
      </a>)}</div>
      <div className="section-foot" data-reveal><Link href="/insights" className="link-arrow">Browse the IRIS reading room<ArrowUpRight size={15} aria-hidden="true" /></Link></div>
    </div>
  </section>;
}

export function Trust({ c }: C) {
  return <section id="trust" className="section" aria-labelledby="trust-title">
    <div className="container split">
      <div data-reveal>
        <p className="eyebrow">{c.trust.eyebrow}</p>
        <h2 id="trust-title" className="display split-title">{c.trust.title}</h2>
      </div>
      <ol className="trust-list">{c.trust.items.map((item, i) => <li key={item.title} data-reveal style={{ ["--d" as string]: i }}><span className="card-index">0{i + 1}</span><div><h3 className="t-title">{item.title}</h3><p className="t-body">{item.body}</p></div></li>)}</ol>
    </div>
  </section>;
}

/** Ecosystem: one card shape for every product; the live product is the only dark surface. */
export function Ecosystem({ c }: C) {
  return <section id="ecosystem" className="section" aria-labelledby="ecosystem-title">
    <div className="container">
      <SectionHeader id="ecosystem-title" label={c.bento.eyebrow} title={c.bento.title} />
      <div className="ecosystem-grid">{c.bento.tiles.map((tile, i) => <Link key={tile.title} href={internal(tile.href)} className={`card card-link ecosystem-tile${i === 0 ? " ecosystem-tile-primary" : ""}`} data-reveal style={{ ["--d" as string]: i }}>
        <div className="ecosystem-top"><span className="card-index">0{i + 1}</span><span className={i === 0 ? "badge ecosystem-badge-primary" : statusTone(tile.status)}>{tile.status}</span></div>
        <div className="ecosystem-copy"><h3 className="ecosystem-title">{tile.title}</h3><p>{tile.body}</p></div>
        <ArrowUpRight className="ecosystem-arrow" size={18} aria-hidden="true" />
      </Link>)}</div>
    </div>
  </section>;
}

export function FinalInvitation({ c }: C) {
  return <section className="final" aria-labelledby="final-title">
    <div className="container">
      <div className="final-panel" data-reveal>
        <div>
          <p className="eyebrow final-eyebrow">{c.final.eyebrow}</p>
          <h2 id="final-title" className="display">{c.final.title}</h2>
          <p className="final-body">{c.final.body}</p>
        </div>
        <Link href={internal(c.final.action_href)} className="btn btn-on-dark btn-lg">{c.final.action}<ArrowUpRight size={17} aria-hidden="true" /></Link>
      </div>
    </div>
  </section>;
}
