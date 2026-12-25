"use client";

import Image from "next/image";
import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import { ArrowUpRight, Search } from "lucide-react";
import { fetchInsightArticles, fetchInsightCategories, fetchInsightFeatured, searchInsightArticles, type InsightArticle, type InsightCategory } from "@iris/api-client";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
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
  const heading = active ? categories.find((c) => c.slug === active)?.name : query ? "Search results" : "The reading room";
  return <>
    <a href="#main" className="skip-link">Skip to content</a>
    <SiteHeader />
    <main id="main" className="insights-page">
      <section className="container page-masthead">
        <p className="eyebrow">IRIS / Insights</p>
        <h1 className="display-xl page-title">Knowledge for every point of view.</h1>
        <div className="page-masthead-foot">
          <p className="lead">Carefully sourced, accessible guides to vision, eye health and everyday care. Every guide lists its references.</p>
          <form className="search" onSubmit={submitSearch} role="search">
            <Search size={18} aria-hidden="true" />
            <label className="sr-only" htmlFor="insight-search">Search Insights</label>
            <input id="insight-search" value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} placeholder="Search eye health topics" />
          </form>
        </div>
      </section>

      {featured && !query && !active && <section className="container" aria-label="Featured guide">
        <Link href={`/insights/${featured.slug}`} className="card card-link feature-card">
          <div className="media feature-media"><Image src="/images/iris-science-editorial.jpg" alt="A clear lens resting beside an optical diagram of the eye" fill sizes="(max-width: 900px) 92vw, 50vw" /></div>
          <div className="feature-body">
            <p className="t-label">Featured guide · {featured.category?.name}</p>
            <h2 className="display feature-title">{featured.title}</h2>
            <p className="lead">{featured.summary}</p>
            <div className="article-meta"><span>{featured.reading_time_minutes} min read</span><span>Not medically reviewed</span></div>
            <span className="link-arrow">Read the guide<ArrowUpRight size={16} aria-hidden="true" /></span>
          </div>
        </Link>
      </section>}

      <section className="container section insights-library" aria-labelledby="library-title">
        <header className="library-head">
          <div><p className="eyebrow">Explore the journal</p><h2 id="library-title" className="display library-title">{heading}</h2></div>
          <span className="t-meta numeric">{total.toString().padStart(2, "0")} articles</span>
        </header>
        <div className="category-strip" role="group" aria-label="Filter by category">
          <button type="button" className={`chip ${!active ? "selected" : ""}`} aria-pressed={!active} onClick={() => { setActive(""); setPage(1); }}>All topics</button>
          {categories.map((category) => <button type="button" key={category.id} className={`chip ${active === category.slug ? "selected" : ""}`} aria-pressed={active === category.slug} onClick={() => { setActive(active === category.slug ? "" : category.slug); setPage(1); }}>{category.name}<sup>{category.article_count}</sup></button>)}
        </div>
        {busy ? <div className="reading-grid" role="status" aria-label="Loading the reading room">{[0, 1, 2].map((i) => <div key={i} className="skeleton" style={{ height: 260 }} />)}</div>
          : error ? <div className="alert alert-bad insights-state" role="alert">{error}</div>
          : articles.length === 0 ? <div className="empty insights-state"><Search size={24} /><p className="t-title">No articles match this search yet.</p><p className="t-body">Try a broader term or another topic.</p></div>
          : <>
            <div className="reading-grid insights-article-grid">{articles.map((article, index) => <Link key={article.id} href={`/insights/${article.slug}`} className="card card-link reading-card">
              <div className="reading-top"><span className="badge badge-info">{article.category?.name ?? "IRIS Insights"}</span><span className="card-index numeric">{String((page - 1) * 9 + index + 1).padStart(2, "0")}</span></div>
              <h3 className="t-title reading-title">{article.title}</h3>
              <p className="t-body">{article.summary}</p>
              <div className="reading-foot"><div className="article-meta"><span>{article.reading_time_minutes} min read</span><span>Not medically reviewed</span></div><ArrowUpRight size={17} aria-hidden="true" /></div>
            </Link>)}</div>
            {pages > 1 && <nav className="pagination insights-pagination" aria-label="Article pages"><button type="button" className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><span className="t-small numeric">Page {page} of {pages}</span><button type="button" className="btn btn-secondary btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button></nav>}
          </>}
      </section>
    </main>
    <SiteFooter />
  </>;
}
