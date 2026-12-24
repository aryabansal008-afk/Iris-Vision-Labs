import Link from "next/link";
import { ArrowDown, Check } from "lucide-react";
import type { HomeContent } from "@iris/api-client";
import { SiteNavigation } from "@/components/site-navigation";
import { HeroEye } from "@/components/landing/hero-eye";

export function EyeHero({ content }: { content: HomeContent["landing"] }) {
  const { hero, nav, access } = content;
  const words = hero.headline.split(/\s+/);
  const notes = access.items.slice(0, 3);
  return <section className="eye-hero" aria-labelledby="landing-title">
    <div className="eye-hero-stage" aria-hidden="true">
      <HeroEye className="eye-hero-canvas" />
      <div className="eye-hero-shade" />
      {[0, 1, 2, 3, 4].map((i) => <span key={i} className={`eye-spark eye-spark-${i + 1}`} />)}
    </div>
    <SiteNavigation content={nav} variant="overlay" />
    <div className="eye-hero-side">
      <p className="eye-hero-eyebrow">{hero.eyebrow}</p>
      <p className="eye-hero-summary">{hero.summary}</p>
      <div className="eye-hero-actions">
        <Link href={hero.primary_href} className="bracket-button"><span>{hero.primary}</span></Link>
        <a href={hero.secondary_href} className="eye-hero-link">{hero.secondary}<ArrowDown size={14} /></a>
      </div>
    </div>
    <div className="eye-hero-ruler" aria-hidden="true">
      <span>Laptop</span><i>{Array.from({ length: 11 }, (_, i) => <b key={i} />)}<em /></i><span>Pilot</span>
    </div>
    <h1 id="landing-title" className="eye-hero-title">
      {words.map((word, i) => <span key={`${word}-${i}`}><span className="eye-word"><span style={{ ["--i" as string]: i }}>{word}</span></span>{i < words.length - 1 ? " " : null}</span>)}
    </h1>
    <ul className="eye-hero-notes" aria-label="Pilot scope">
      {notes.map((item) => <li key={item.title}><Check size={14} aria-hidden="true" />{item.title}<small>{item.status}</small></li>)}
    </ul>
    <p className="eye-hero-limit">{hero.limitation}</p>
  </section>;
}
