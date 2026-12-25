"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, Minus, Plus, Volume2, VolumeX } from "lucide-react";
import { fetchInsightArticle, requestEducationalAssistance, type InsightArticleDetail, type InsightAssistance } from "@iris/api-client";
import { AssistantLanguageControl, useAssistantLocale } from "@/components/assistant-language";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { loadInsightsSnapshot } from "@/lib/public-content-snapshot";

export default function InsightArticlePage() {
  const params = useParams<{ slug: string }>();
  const [article, setArticle] = useState<InsightArticleDetail | null>(null);
  const [error, setError] = useState("");
  const [scale, setScale] = useState(1);
  const [speaking, setSpeaking] = useState(false);
  const [assistance, setAssistance] = useState<InsightAssistance | null>(null);
  const [assisting, setAssisting] = useState(false);
  const [locale, setLocale] = useAssistantLocale();
  useEffect(() => {
    let active = true;
    fetchInsightArticle(params.slug).then((value) => { if (active) setArticle(value); }).catch(async () => {
      try {
        const snapshot = await loadInsightsSnapshot();
        const saved = snapshot.details[params.slug];
        if (active && saved) setArticle(saved);
        else if (active) setError("This guide is not included in the saved public copy. Reconnect to retrieve it.");
      } catch {
        if (active) setError("This guide is unavailable. Reconnect to access the live reading service.");
      }
    });
    return () => { active = false; };
  }, [params.slug]);
  useEffect(() => () => { window.speechSynthesis?.cancel(); }, []);
  const speak = () => {
    if (!article || !("speechSynthesis" in window)) return;
    if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); return; }
    const text = [article.title, article.summary, ...article.body.sections.flatMap((section) => [section.heading, ...(section.paragraphs ?? []), ...(section.bullets ?? [])])].join(". ");
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => setSpeaking(false); utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance); setSpeaking(true);
  };
  const ask = async (task: "article_simplification" | "language_accessibility" | "myth_clarification") => {
    if (!article) return; setAssisting(true);
    try {
      const result = await requestEducationalAssistance(article.slug, task === "article_simplification" ? "simplify" : task === "language_accessibility" ? "language_adaptation" : "myth_clarification", locale, ["plain_language", "short_steps"]);
      setAssistance({ ...result, source_references: article.sources });
    }
    catch { setAssistance({ status: "fallback", message: "Reading assistance requires an active service. You can continue with this saved guide and its linked references, no screening result is affected.", source_references: article.sources, prompt_version: "insights-assistance-v1" }); }
    finally { setAssisting(false); }
  };
  const longDate = (value: string) => new Intl.DateTimeFormat(undefined, { dateStyle: "long" }).format(new Date(value));
  const shell = (body: React.ReactNode) => <><a href="#main" className="skip-link">Skip to content</a><SiteHeader /><main id="main" className="insights-page">{body}</main><SiteFooter /></>;
  if (error) return shell(<div className="container article-load-state"><div className="alert alert-bad" role="alert"><span>{error} <Link href="/insights">Back to Insights</Link></span></div></div>);
  if (!article) return shell(<div className="container article-load-state" role="status"><div className="skeleton" style={{ height: 48, maxWidth: 560 }} /><div className="skeleton" style={{ height: 18, maxWidth: 420, marginTop: 18 }} /><div className="skeleton" style={{ height: 320, marginTop: 40 }} /><span className="sr-only">Opening guide…</span></div>);
  return shell(<>
    <article className="container insight-article" style={{ "--reading-scale": scale } as React.CSSProperties}>
      <Link href="/insights" className="link-arrow back-link"><ArrowLeft size={15} aria-hidden="true" />All Insights</Link>
      <header className="article-header">
        <p className="eyebrow">{article.category?.name ?? "IRIS Insights"}</p>
        <h1 className="display article-title">{article.title}</h1>
        <p className="lead">{article.summary}</p>
        <div className="article-meta article-byline"><span>Published {longDate(article.published_at)}</span><span>{article.reading_time_minutes} min read</span>{article.reviewed_at ? <span>Reviewed {longDate(article.reviewed_at)}</span> : <span className="not-reviewed">Not medically reviewed</span>}</div>
      </header>
      <div className="article-tools" role="group" aria-label="Reading controls">
        <div className="article-tools-size"><span className="t-small">Text size</span><button type="button" className="iris-icon-button" aria-label="Decrease text size" onClick={() => setScale(Math.max(.9, scale - .1))}><Minus size={15} /></button><button type="button" className="iris-icon-button" aria-label="Increase text size" onClick={() => setScale(Math.min(1.3, scale + .1))}><Plus size={15} /></button></div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={speak} disabled={typeof window !== "undefined" && !("speechSynthesis" in window)}>{speaking ? <VolumeX size={16} /> : <Volume2 size={16} />}{speaking ? "Stop reading" : "Listen"}</button>
      </div>
      <div className="article-layout">
        <div className="article-body">
          {article.body.sections.map((section, index) => <section key={`${section.heading}-${index}`}><h2>{section.heading}</h2>{section.paragraphs?.map((paragraph, i) => <p key={i}>{paragraph}</p>)}{section.bullets && <ul>{section.bullets.map((item, i) => <li key={i}>{item}</li>)}</ul>}</section>)}
          <aside className="alert article-disclaimer"><div><strong>About this guide</strong><p>This educational article has not been medically reviewed. It is not a diagnosis or personal treatment advice. Seek qualified eye care for concerns or changes in vision.</p></div></aside>
          <section className="article-sources">
            <p className="eyebrow">Evidence trail</p>
            <h2>Sources and further reading</h2>
            {article.sources.length ? <ol>{article.sources.map((source) => <li key={source.id}><a href={source.url} target="_blank" rel="noreferrer">{source.title}<ArrowUpRight size={14} aria-hidden="true" /><span className="sr-only"> (opens in a new tab)</span></a><span className="t-meta">{source.organization}{source.updated_at ? ` · Updated ${new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(source.updated_at))}` : ""}{source.claim_scope ? ` · ${source.claim_scope}` : ""}</span></li>)}</ol> : <p className="t-body">No references have been attached to this guide yet.</p>}
          </section>
        </div>
        <aside className="card article-assistant">
          <p className="t-label">IRIS Adaptive Intelligence</p>
          <h2 className="t-title">Read it your way.</h2>
          <p className="t-small">Request a simpler explanation or language adaptation. Assistant output is educational and does not change screening results.</p>
          <AssistantLanguageControl locale={locale} onChange={setLocale} />
          <div className="stack" style={{ gap: 8 }}>
            <button type="button" className="btn btn-primary btn-block" disabled={assisting} onClick={() => ask("article_simplification")}>Simplify this guide</button>
            <button type="button" className="btn btn-secondary btn-block" disabled={assisting} onClick={() => ask("language_accessibility")}>Adapt language</button>
          </div>
          <p className="t-small assistant-status">{assisting ? "Preparing explanation…" : "Grounded explanations are available only after content and sources are reviewed."}</p>
          {assistance && <div className="alert assistant-result" role="status"><div><strong>{assistance.status === "fallback" ? "Reading support" : "Explanation"}</strong><p>{assistance.message}</p>{assistance.source_references.map((source) => <a key={source.id} href={source.url} target="_blank" rel="noreferrer">{source.organization}: {source.title}</a>)}</div></div>}
        </aside>
      </div>
    </article>
    {!!article.related.length && <section className="container section related-articles" aria-labelledby="related-title">
      <p className="eyebrow">Continue exploring</p>
      <h2 id="related-title" className="display related-title">Related guides</h2>
      <div className="reading-grid">{article.related.map((item) => <Link key={item.id} href={`/insights/${item.slug}`} className="card card-link reading-card"><div className="reading-top"><span className="badge badge-info">{item.category?.name ?? "IRIS Insights"}</span></div><h3 className="t-title reading-title">{item.title}</h3><div className="reading-foot"><span className="t-meta">{item.reading_time_minutes} min read</span><ArrowUpRight size={17} aria-hidden="true" /></div></Link>)}</div>
    </section>}
  </>);
}
