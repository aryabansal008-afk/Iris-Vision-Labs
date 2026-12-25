import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, ShieldCheck } from "lucide-react";
import type { HomeContent } from "@iris/api-client";
import { EraseReveal } from "./erase-reveal";

const TICKS = Array.from({ length: 41 }, (_, i) => i);

/** Split a headline into two lines at the most balanced word boundary (first line never shorter by much). */
function twoLines(text: string): [string, string] {
  const words = text.trim().split(/\s+/);
  if (words.length < 3) return [text, ""];
  let best = 1;
  let bestScore = Infinity;
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" ").length;
    const b = words.slice(i).join(" ").length;
    const score = Math.abs(a - b) + (a < b ? 2 : 0);
    if (score < bestScore) { bestScore = score; best = i; }
  }
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}

/**
 * Editorial hero. Copy on the left at a controlled measure; on the right, one
 * art-directed photograph (light through a lens resolving into an iris) with a
 * calibration scale along its edge, which is what IRIS actually does: it sizes
 * every letter from measurements. No floating eyes, glows or decoration.
 */
export function Hero({ content }: { content: HomeContent["landing"] }) {
  const { hero } = content;
  const primaryHref = hero.primary_href === "/scan" ? "/assess" : hero.primary_href;
  return <section className="hero" aria-labelledby="landing-title">
    <div className="container hero-grid">
      <div className="hero-copy">
        <p className="eyebrow"><span className="hero-dot" aria-hidden="true" />{hero.eyebrow}</p>
        <h1 id="landing-title" className="display-xl hero-title">{twoLines(hero.headline).filter(Boolean).map((line, i) => <span key={line} className="hero-line">{i > 0 ? " " : ""}{line}</span>)}</h1>
        <p className="lead hero-lead">{hero.summary}</p>
        <div className="hero-actions">
          <Link href={primaryHref} className="btn btn-primary btn-lg">{hero.primary}<ArrowUpRight size={17} aria-hidden="true" /></Link>
          <a href={hero.secondary_href} className="link-arrow">{hero.secondary}<ArrowDown size={15} aria-hidden="true" /></a>
        </div>
        <p className="hero-note"><ShieldCheck size={16} aria-hidden="true" /><span>{hero.limitation}</span></p>
      </div>

      <figure className="hero-figure">
        <div className="media hero-media">
          <Image src="/images/iris-lens-editorial.jpg" alt="Light passing through a clear lens and resolving into the pattern of an iris on a pale surface" fill priority sizes="(max-width: 900px) 92vw, 46vw" />
          <EraseReveal src="/images/iris-lens-editorial.jpg" />
          <div className="hero-panel">
            <p className="t-label">Calibrated, not estimated</p>
            <p>Letter sizes come from your measured screen and seat, then the IRIS service scores every answer.</p>
          </div>
          <div className="hero-scale" aria-hidden="true">
            {TICKS.map((i) => <i key={i} data-major={i % 10 === 0 || undefined} />)}
          </div>
        </div>
        <figcaption className="hero-caption"><span className="card-index">Fig. 01</span><span>{hero.caption}</span></figcaption>
      </figure>
    </div>
    <div className="container hero-meta">
      <span className="badge badge-accent badge-dot">{hero.status}</span>
      <a href="#vision-context" className="hero-scroll" aria-label="Continue to the next section"><ArrowDown size={16} aria-hidden="true" /></a>
    </div>
  </section>;
}
