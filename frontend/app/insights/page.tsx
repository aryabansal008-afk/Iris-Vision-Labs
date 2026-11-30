"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Search } from "lucide-react";
import { fetchInsightArticles, fetchInsightCategories, fetchInsightFeatured, searchInsightArticles, type InsightArticle, type InsightCategory } from "@iris/api-client";
import "./insights.css";
import { ThemeToggle } from "@/components/theme-toggle";
import { TiltCard } from "@/components/tilt-card";
import { filterSnapshotArticles, loadInsightsSnapshot } from "@/lib/public-content-snapshot";

export default function InsightsPage() {
  const [categories, setCategories] = useState<InsightCategory[]>([]);
  const [featured, setFeatured] = useState<InsightArticle | null>(null);
  const [articles, setArticles] = useState<InsightArticle[]>([]);
  const [active, setActive] = useState("");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([fetchInsightCategories(), fetchInsightFeatured()]).then(([c, f]) => {
      if (active) { setCategories(c); setFeatured(f); }
    }).catch(async () => {
      try {
        const snapshot = await loadInsightsSnapshot();
        if (active) { setCategories(snapshot.categories); setFeatured(snapshot.featured); }
      } catch {
        if (active) setError("Insights content is temporarily unavailable. Please reconnect and retry.");
      }
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    setBusy(true);
    const timer = window.setTimeout(() => {
      const params = { category: active || undefined, page, page_size: 9 };
      (query.trim().length >= 2 ? searchInsightArticles({ ...params, q: query.trim() }) : fetchInsightArticles(params))
        .then((result) => { setArticles(result.items); setPages(result.pages); setTotal(result.total); setError(""); })
        .catch(async () => {
          try {
            const snapshot = await loadInsightsSnapshot();
            const result = filterSnapshotArticles(snapshot, { category: active, query, page, pageSize: 9 });
            setArticles(result.items); setPages(result.pages); setTotal(result.total); setError("");
          } catch { setError("We could not load articles or the saved public reading copy. Reconnect and retry."); }
        })
        .finally(() => setBusy(false));
    }, query ? 180 : 0);
    return () => window.clearTimeout(timer);
  }, [active, query, page]);

  function submitSearch(event: FormEvent) { event.preventDefault(); }
  return <main className="insights-page">
    <header className="insights-nav"><Link href="/" className="insights-brand">IRIS<span>·</span><small>INSIGHTS</small></Link><nav aria-label="Main navigation"><Link href="/scan">Scan</Link><Link href="/insights" aria-current="page">Insights</Link><Link href="/#science">Science</Link><Link href="/login">Demo login</Link></nav><ThemeToggle /><Link className="iris-button" href="/scan">Start a vision check <ArrowUpRight size={16}/></Link></header>
    <section className="insights-masthead"><p className="editorial-label">A clear view of eye health</p><h1>Knowledge for<br/><em>every point of view.</em></h1><p className="insights-deck">Carefully sourced, accessible guides to vision, eye health and everyday care.</p><form className="insights-search" onSubmit={submitSearch} role="search"><Search size={19}/><label className="sr-only" htmlFor="insight-search">Search Insights</label><input id="insight-search" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Search eye health topics"/><span>↵</span></form><span className="masthead-index">IRIS JOURNAL&nbsp;&nbsp; / &nbsp;&nbsp;01 to 08</span></section>
    {featured && !query && !active && <section className="insights-feature" aria-label="Featured article"><div className="feature-art"><span>FIELD NOTES<br/>ON VISION</span><i aria-hidden="true"/><b>01</b></div><div className="feature-copy"><p className="editorial-label">Featured guide · {featured.category?.name}</p><h2>{featured.title}</h2><p>{featured.summary}</p><div className="article-meta"><span>{featured.reading_time_minutes} min read</span><span>Not medically reviewed</span></div><Link className="text-link" href={`/insights/${featured.slug}`}>Read the guide <ArrowUpRight size={17}/></Link></div></section>}
    <section className="insights-library"><div className="library-heading"><div><p className="editorial-label">Explore the journal</p><h2>{active ? categories.find((c) => c.slug === active)?.name : query ? "Search results" : "The reading room"}</h2></div><span>{total.toString().padStart(2,"0")} ARTICLES</span></div>
      <div className="category-strip" aria-label="Filter by category"><button className={!active ? "selected" : ""} onClick={() => { setActive(""); setPage(1); }}>All topics</button>{categories.map((category) => <button key={category.id} className={active === category.slug ? "selected" : ""} onClick={() => { setActive(active === category.slug ? "" : category.slug); setPage(1); }}>{category.name}<sup>{category.article_count}</sup></button>)}</div>
      {busy ? <div className="insights-state" role="status">Loading the reading room…</div> : error ? <div className="insights-state" role="alert">{error}</div> : articles.length === 0 ? <div className="insights-state">No articles match this search yet.</div> : <><div className="insights-article-grid">{articles.map((article, index) => <TiltCard key={article.id} className={`insights-tilt tone-${index % 4}`} label={article.title} href={`/insights/${article.slug}`}><article className="reading-card"><div className="reading-art"><span>{article.category?.name}</span><b>{String((page - 1) * 9 + index + 1).padStart(2,"0")}</b><i aria-hidden="true"/></div><div className="reading-card-copy"><div className="article-meta"><span>{article.reading_time_minutes} min read</span><span>Not medically reviewed</span></div><h3>{article.title}</h3><p>{article.summary}</p><span className="read-guide">Read guide <ArrowDownRight size={16}/></span></div></article></TiltCard>)}</div>{pages > 1 && <nav className="insights-pagination" aria-label="Article pages"><button disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span>Page {page} of {pages}</span><button disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button></nav>}</>}
    </section>
    <footer className="insights-footer"><Link href="/">IRIS<span>·</span></Link><p>Preliminary vision screening is not a diagnosis or a substitute for a comprehensive eye examination.</p><Link href="/scan">Explore IRIS Scan <ArrowUpRight size={15}/></Link></footer>
  </main>;
}
