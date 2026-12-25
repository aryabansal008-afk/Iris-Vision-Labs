"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Activity, ArrowUpRight, Eye, LogOut, ShieldCheck, Sparkles } from "lucide-react";
import {
  fetchAuthMe, fetchMonitorHistory, fetchMonitorPreferences, fetchMonitorTrends,
  fetchRecommendedInsights, logout, saveMonitorPreferences,
  type AuthPrincipal, type InsightArticle, type MonitorHistory, type MonitorPreferences, type MonitorTrends,
} from "@iris/api-client";
import { EmptyState, ErrorState, LoadingState, QualityIndicator } from "@/components/ui-states";
import { ResponsiveChartContainer } from "@/components/responsive-chart-container";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

const preferenceOptions = [
  ["large_text", "Larger reading text"], ["high_contrast", "Higher contrast"],
  ["reduced_motion", "Reduced motion"], ["screen_reader_support", "Screen-reader support"],
  ["simplified_language", "Simplified language"], ["spoken_instructions", "Spoken instructions"],
] as const;

export default function MonitorPage() {
  const [principal, setPrincipal] = useState<AuthPrincipal | null>(null);
  const [history, setHistory] = useState<MonitorHistory | null>(null);
  const [trends, setTrends] = useState<MonitorTrends | null>(null);
  const [preferences, setPreferences] = useState<MonitorPreferences>({ locale: "en", accessibility_preferences: [] });
  const [articles, setArticles] = useState<InsightArticle[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20_000);
    setBusy(true);
    setError("");
    setHistory(null);
    const loadArchive = async () => {
      try {
        const me = await fetchAuthMe({ signal: controller.signal });
        if (!active) return;
        setPrincipal(me);
        if (me.principal_type !== "user" || !me.is_demo) return;
        const [h, t, p] = await Promise.all([
          fetchMonitorHistory({ signal: controller.signal }),
          fetchMonitorTrends({ signal: controller.signal }),
          fetchMonitorPreferences({ signal: controller.signal }),
        ]);
        const a = await fetchRecommendedInsights({ limit: 3 }, { signal: controller.signal }).catch(() => []);
        if (active) { setHistory(h); setTrends(t); setPreferences(p); setArticles(a); }
      } catch {
        if (active) setError(controller.signal.aborted
          ? "The Monitor service did not respond in time. Retry when your connection is ready."
          : "Monitor could not load from IRIS. Your account data has not been changed.");
      } finally { if (active) setBusy(false); }
    };
    void loadArchive();
    return () => { active = false; window.clearTimeout(timeout); controller.abort(); };
  }, [loadAttempt]);

  const allPoints = useMemo(() => [...(trends?.right_eye ?? []), ...(trends?.left_eye ?? [])], [trends]);
  const togglePreference = (value: string) => setPreferences((current) => ({
    ...current,
    accessibility_preferences: current.accessibility_preferences.includes(value)
      ? current.accessibility_preferences.filter((item) => item !== value)
      : [...current.accessibility_preferences, value],
  }));
  const save = async () => {
    setSaving(true); setSaved(false);
    try { setPreferences(await saveMonitorPreferences(preferences)); setSaved(true); }
    catch { setError("Preferences could not be saved. Try again when the service is available."); }
    finally { setSaving(false); }
  };
  const signOut = async () => {
    setSigningOut(true);
    try { await logout(); window.location.assign("/"); }
    catch { setSigningOut(false); setError("Sign out could not be completed. Try again."); }
  };

  const isDemo = principal?.principal_type === "user" && principal.is_demo;
  return <>
    <a href="#main" className="skip-link">Skip to content</a>
    <SiteHeader />
    <main id="main" className="monitor-page">
      <section className="container page-masthead">
        <p className="eyebrow">IRIS / Monitor</p>
        <h1 className="display-xl page-title">Your vision, over time.</h1>
        <div className="page-masthead-foot">
          <p className="lead">Review screening history, report quality and saved accessibility preferences.</p>
          {isDemo && <button type="button" className="btn btn-secondary monitor-signout" onClick={signOut} disabled={signingOut}><LogOut size={15} />{signingOut ? "Signing out…" : "Sign out"}</button>}
        </div>
      </section>

      <div className="container monitor-body">
        {busy ? <LoadingState label="Loading your Monitor archive…" />
          : error && !history ? <ErrorState title="Monitor is unavailable" description={error} action={<div className="btn-row"><button type="button" className="btn btn-primary" onClick={() => setLoadAttempt((current) => current + 1)}>Retry</button><Link href="/login" className="btn btn-ghost">Return to demo access</Link></div>} />
          : !isDemo ? <section className="card monitor-gate"><ShieldCheck size={26} aria-hidden="true" /><h2 className="t-display">The Monitor archive is for the registered demo account.</h2><p className="t-body">Your own assessments live in your history. Guests can view and download their screening reports directly; sign in to the demo to explore the synthetic archive.</p><div className="btn-row"><Link className="btn btn-primary" href="/login">Sign in to Monitor<ArrowUpRight size={16} /></Link><Link className="btn btn-secondary" href="/history">Open my history</Link><Link className="btn btn-ghost" href="/assess">Continue as a guest</Link></div></section>
          : <>
            {error && <div className="alert alert-bad" role="alert">{error}</div>}
            <div className="alert alert-warn synthetic-banner" role="note"><ShieldCheck size={16} aria-hidden="true" /><span><strong>Synthetic demo archive.</strong> These fictional workflow examples are not your health history and are not real examinations. They contain no invented eye measurements.</span></div>
            <section className="stat-row monitor-summary" aria-label="Archive summary">
              <div className="stat"><b className="numeric">{history?.total ?? 0}</b><span>example records · synthetic only</span></div>
              <div className="stat"><b className="numeric">{allPoints.length}</b><span>numeric eye results · none seeded</span></div>
              <div className="stat"><b style={{ fontSize: "1.35rem", lineHeight: "2rem" }}>Not validated</b><span>clinical status of every pilot result</span></div>
              <div className="stat"><b style={{ fontSize: "1.35rem", lineHeight: "2rem" }}>Demo</b><span>account type</span></div>
            </section>

            <section className="app-section" aria-labelledby="history-title">
              <div className="app-section-head"><div><p className="t-label">01 · Screening history</p><h2 id="history-title" className="t-title">Past examples</h2></div><span className="t-meta numeric">{history?.total ?? 0} records</span></div>
              {!history?.items.length ? <EmptyState title="No demo history yet" description="Synthetic examples will appear here when the demo archive is seeded." />
                : <div className="monitor-history">{history.items.map((item, index) => <Link key={item.report_id} href={`/reports/${item.report_id}`} aria-label={`Open report: ${item.event_label}`} className="card card-link monitor-history-card">
                  <div className="monitor-history-date"><span className="card-index">Example {String(history.items.length - index).padStart(2, "0")}</span><time dateTime={item.generated_at}>{new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(item.generated_at))}</time></div>
                  <div className="monitor-history-main"><p className="t-label">{item.module === "distance_visual_acuity" ? "Distance pilot" : "Near pilot"}</p><h3 className="t-subtitle">{item.event_label.replace(/^Synthetic example · /, "")}</h3><p className="t-small">This example stopped without a numeric eye result.</p></div>
                  <div className="monitor-history-status"><QualityIndicator status="not-assessed" label={item.session_status === "INCONCLUSIVE" ? "Inconclusive · no result" : item.measurement_quality} /><span className="t-meta">Both eyes · no numeric result</span></div>
                  <ArrowUpRight className="monitor-card-arrow" size={17} aria-hidden="true" />
                </Link>)}</div>}
            </section>

            <div className="grid monitor-panels">
              <section className="card" aria-labelledby="trend-title">
                <div className="card-head"><div><p className="t-label">02 · Visual performance</p><h2 id="trend-title" className="t-title">Eye-specific trend</h2></div><Activity size={19} aria-hidden="true" /></div>
                <p className="t-small">Backend-recorded pilot thresholds are shown separately for each eye when they exist.</p>
                {trends?.numeric_measurements_available && allPoints.length ? <><div style={{ marginTop: 16 }}><ResponsiveChartContainer label="Synthetic demonstration logMAR trend"><svg viewBox="0 0 760 260" role="img" aria-label="Synthetic demo visual acuity threshold trend, not clinically validated"><path d="M52 30H735M52 90H735M52 150H735M52 210H735" className="chart-grid" /><g className="chart-axis"><text x="10" y="36">0.0</text><text x="10" y="96">0.5</text><text x="10" y="156">1.0</text><text x="10" y="216">1.5</text><text x="52" y="246">Earlier</text><text x="690" y="246">Later</text></g>{[trends.right_eye, trends.left_eye].map((series, i) => series.length > 1 && <polyline key={i} points={series.map((p, n) => `${70 + n * (620 / Math.max(series.length - 1, 1))},${210 - p.value * 120}`).join(" ")} className={i === 0 ? "chart-line-a" : "chart-line-b"} />)}</svg></ResponsiveChartContainer></div><p className="chart-legend"><span className="legend-a">Right eye</span><span className="legend-b">Left eye</span><span className="t-meta">Experimental logMAR pilot values · not clinically validated</span></p></>
                  : <div className="empty monitor-trend-empty" style={{ marginTop: 16 }}><Eye size={26} aria-hidden="true" /><h3 className="t-subtitle">No visual-performance trend is available</h3><p className="t-small">{trends?.unavailable_reason ?? "This demo archive deliberately contains no numeric eye measurements. IRIS will not create values to fill a chart."}</p><p className="t-small">Real guest reports remain private to the guest session and are not copied into this shared demo account.</p></div>}
              </section>
              <section className="card preference-panel" aria-labelledby="pref-title">
                <div className="card-head"><div><p className="t-label">03 · Accessibility</p><h2 id="pref-title" className="t-title">Reading preferences</h2></div><Sparkles size={18} aria-hidden="true" /></div>
                <p className="t-small">These preferences are saved to the demo account and apply to supported IRIS reading controls.</p>
                <div className="form-stack" style={{ marginTop: 16 }}>
                  <div className="grid grid-2" style={{ gap: 8 }}>{preferenceOptions.map(([value, label]) => <label key={value} className="check"><input type="checkbox" checked={preferences.accessibility_preferences.includes(value)} onChange={() => togglePreference(value)} /><span>{label}</span></label>)}</div>
                  <div className="field"><label htmlFor="monitor-locale">Language</label><select id="monitor-locale" value={preferences.locale} onChange={(event) => setPreferences((current) => ({ ...current, locale: event.target.value }))}><option value="en">English</option></select></div>
                  <div><button type="button" className="btn btn-primary" disabled={saving} onClick={save}>{saving ? "Saving…" : saved ? "Saved" : "Save preferences"}</button></div>
                </div>
              </section>
            </div>

            <section className="app-section" aria-labelledby="reading-title">
              <div className="app-section-head"><div><p className="t-label">04 · Continue reading</p><h2 id="reading-title" className="t-title">From IRIS Insights</h2></div><Link href="/insights" className="link-arrow">All articles<ArrowUpRight size={15} aria-hidden="true" /></Link></div>
              {articles.length ? <div className="reading-grid">{articles.map((article) => <Link key={article.id} href={`/insights/${article.slug}`} className="card card-link reading-card"><div className="reading-top"><span className="badge badge-info">{article.category?.name ?? "IRIS Insights"}</span></div><h3 className="t-title reading-title">{article.title}</h3><p className="t-body">{article.summary}</p><div className="reading-foot"><span className="t-meta">Not medically reviewed · {article.reading_time_minutes} min read</span><ArrowUpRight size={17} aria-hidden="true" /></div></Link>)}</div>
                : <p className="t-small">No currently available articles to recommend. Visit Insights to browse the source library.</p>}
            </section>
          </>}
      </div>
    </main>
    <SiteFooter />
  </>;
}
