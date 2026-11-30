"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, ArrowUpRight, Minus, Plus, Volume2, VolumeX } from "lucide-react";
import { fetchInsightArticle, requestEducationalAssistance, type InsightArticleDetail, type InsightAssistance } from "@iris/api-client";
import { ThemeToggle } from "@/components/theme-toggle";
import { AssistantLanguageControl, useAssistantLocale } from "@/components/assistant-language";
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
  if (error) return <main className="insights-page"><div className="article-load-state" role="alert">{error}<p><Link href="/insights">Back to Insights</Link></p></div></main>;
  if (!article) return <main className="insights-page"><div className="article-load-state" role="status">Opening guide…</div></main>;
  return <main className="insights-page">
    <header className="insights-nav"><Link href="/" className="insights-brand">IRIS<span>·</span><small>INSIGHTS</small></Link><nav aria-label="Main navigation"><Link href="/scan">Scan</Link><Link href="/insights" aria-current="page">Insights</Link><Link href="/#science">Science</Link><Link href="/login">Demo login</Link></nav><ThemeToggle /><Link className="iris-button" href="/scan">Start a vision check <ArrowUpRight size={16}/></Link></header>
    <article className="insight-article" style={{ "--reading-scale": scale } as React.CSSProperties}>
      <Link href="/insights" className="back-to-library"><ArrowLeft size={15}/> All Insights</Link>
      <header className="article-header"><p className="editorial-label">{article.category?.name ?? "IRIS Insights"}</p><h1>{article.title}</h1><p className="article-summary">{article.summary}</p><div className="article-byline"><span>Published {new Intl.DateTimeFormat(undefined,{dateStyle:"long"}).format(new Date(article.published_at))}</span><span>{article.reading_time_minutes} min read</span>{article.reviewed_at ? <span>Reviewed {new Intl.DateTimeFormat(undefined,{dateStyle:"long"}).format(new Date(article.reviewed_at))}</span> : <span className="not-reviewed">Not medically reviewed</span>}</div></header>
      <div className="article-tools" aria-label="Reading controls"><div><span>Text size</span><button aria-label="Decrease text size" onClick={() => setScale(Math.max(.9, scale - .1))}><Minus size={15}/></button><button aria-label="Increase text size" onClick={() => setScale(Math.min(1.3, scale + .1))}><Plus size={15}/></button></div><button onClick={speak} disabled={!("speechSynthesis" in window)}>{speaking ? <VolumeX size={16}/> : <Volume2 size={16}/>} {speaking ? "Stop reading" : "Listen"}</button></div>
      <div className="article-layout"><div className="article-body">{article.body.sections.map((section, index) => <section key={`${section.heading}-${index}`}><h2>{section.heading}</h2>{section.paragraphs?.map((paragraph, i) => <p key={i}>{paragraph}</p>)}{section.bullets && <ul>{section.bullets.map((item, i) => <li key={i}>{item}</li>)}</ul>}</section>)}<aside className="article-disclaimer"><strong>About this guide</strong><p>This educational article has not been medically reviewed. It is not a diagnosis or personal treatment advice. Seek qualified eye care for concerns or changes in vision.</p></aside>
      <section className="article-sources"><p className="editorial-label">Evidence trail</p><h2>Sources and further reading</h2>{article.sources.length ? <ol>{article.sources.map((source) => <li key={source.id}><a href={source.url} target="_blank" rel="noreferrer">{source.title} <ArrowUpRight size={14}/></a><span>{source.organization}{source.updated_at ? ` · Updated ${new Intl.DateTimeFormat(undefined,{dateStyle:"medium"}).format(new Date(source.updated_at))}` : ""}{source.claim_scope ? ` · ${source.claim_scope}` : ""}</span></li>)}</ol> : <p>No references have been attached to this guide yet.</p>}</section></div>
      <aside className="article-assistant"><p className="editorial-label">IRIS Adaptive Intelligence</p><h2>Read it your way.</h2><p>Request a simpler explanation or language adaptation. Assistant output is educational and does not change screening results.</p><AssistantLanguageControl locale={locale} onChange={setLocale}/><button disabled={assisting} onClick={() => ask("article_simplification")}>Simplify this guide</button><button disabled={assisting} onClick={() => ask("language_accessibility")}>Adapt language</button><p className="assistant-status">{assisting ? "Preparing explanation…" : "Grounded explanations are available only after content and sources are reviewed."}</p>{assistance && <div className="assistant-result" role="status"><strong>{assistance.status === "fallback" ? "Reading support" : "Explanation"}</strong><p>{assistance.message}</p>{assistance.source_references.map((source) => <a key={source.id} href={source.url} target="_blank" rel="noreferrer">{source.organization}: {source.title}</a>)}</div>}</aside></div>
    </article>
    {!!article.related.length && <section className="related-articles"><p className="editorial-label">Continue exploring</p><h2>Related guides</h2><div>{article.related.map((item) => <Link key={item.id} href={`/insights/${item.slug}`}><span>{item.category?.name}</span><strong>{item.title}</strong><small>{item.reading_time_minutes} min read <ArrowUpRight size={14}/></small></Link>)}</div></section>}
    <footer className="insights-footer"><Link href="/">IRIS<span>·</span></Link><p>Preliminary vision screening is not a diagnosis or a substitute for a comprehensive eye examination.</p><Link href="/scan">Explore IRIS Scan <ArrowUpRight size={15}/></Link></footer>
  </main>;
}
