"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Activity, ArrowLeft, ArrowUpRight, Eye, LogOut, ShieldCheck, Sparkles } from "lucide-react";
import {
  fetchAuthMe, fetchMonitorHistory, fetchMonitorPreferences, fetchMonitorTrends,
  fetchRecommendedInsights, logout, saveMonitorPreferences,
  type AuthPrincipal, type InsightArticle, type MonitorHistory, type MonitorPreferences, type MonitorTrends,
} from "@iris/api-client";
import { ThemeToggle } from "@/components/theme-toggle";
import { TiltCard } from "@/components/tilt-card";
import { EmptyState, ErrorState, LoadingState, QualityIndicator } from "@/components/ui-states";
import { ResponsiveChartContainer } from "@/components/responsive-chart-container";
import "./monitor.css";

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

  return <main className="monitor-page">
    <header className="monitor-nav"><Link href="/" className="monitor-brand"><span><Eye size={19}/></span>IRIS <small>MONITOR</small></Link><nav aria-label="Main navigation"><Link href="/scan">Scan</Link><Link href="/insights">Insights</Link><Link href="/">Science</Link></nav><div className="monitor-nav-actions"><ThemeToggle/><button className="monitor-signout" onClick={signOut} disabled={signingOut}><LogOut size={15}/>{signingOut ? "Signing out…" : "Sign out"}</button></div></header>
    <section className="monitor-hero"><div><p className="monitor-kicker">IRIS / PERSONAL HISTORY</p><h1>Your vision,<br/><em>over time.</em></h1><p>Review screening history, report quality, and saved accessibility preferences.</p></div><div className="monitor-hero-index"><span>DEMO ARCHIVE</span><b>09</b><small>MONITOR</small></div></section>
    {busy ? <LoadingState label="Loading your Monitor archive…"/> : error && !history ? <ErrorState title="Monitor is unavailable" description={error} action={<div className="monitor-error-actions"><button className="iris-button" onClick={() => setLoadAttempt((current) => current + 1)}>Retry</button><Link href="/login">Return to demo access</Link></div>}/> : principal?.principal_type !== "user" || !principal.is_demo ? <section className="monitor-gate"><ShieldCheck size={26}/><h2>The Monitor dashboard is for the registered demo account.</h2><p>Guests can view and download their own screening reports directly. Sign in to explore the synthetic demonstration archive.</p><Link className="iris-button" href="/login">Sign in to Monitor <ArrowUpRight size={16}/></Link><Link href="/scan">Continue as a guest</Link></section> : <>
      {error && <div className="monitor-inline-error" role="alert">{error}</div>}
      <section className="synthetic-banner" role="note"><span>SYNTHETIC DEMO ARCHIVE</span><p>These fictional workflow examples are not your health history and are not real examinations. They contain no invented eye measurements.</p></section>
      <section className="monitor-summary" aria-label="Archive summary"><div><span>EXAMPLE RECORDS</span><b>{history?.total ?? 0}</b><small>synthetic only</small></div><div><span>NUMERIC EYE RESULTS</span><b>{allPoints.length}</b><small>no values are seeded for this demo</small></div><div><span>CLINICAL STATUS</span><b>Not validated</b><small>for every IRIS pilot result</small></div></section>
      <section className="monitor-section"><div className="monitor-section-heading"><div><p className="monitor-kicker">01 / SCREENING HISTORY</p><h2>Past examples</h2></div><span>{history?.total ?? 0} RECORDS</span></div>
        {!history?.items.length ? <EmptyState title="No demo history yet" description="Synthetic examples will appear here when the demo archive is seeded."/> : <div className="monitor-history">{history.items.map((item, index) => <TiltCard key={item.report_id} href={`/reports/${item.report_id}`} label={`Open report: ${item.event_label}`} className={`monitor-history-tilt monitor-tone-${index % 3}`}><article className="monitor-history-card"><div className="monitor-history-date"><span>EXAMPLE {String(history.items.length - index).padStart(2, "0")}</span><time dateTime={item.generated_at}>{new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(item.generated_at))}</time></div><div className="monitor-history-main"><p className="monitor-event-type">{item.module === "distance_visual_acuity" ? "DISTANCE PILOT" : "NEAR PILOT"}</p><h3>{item.event_label.replace(/^Synthetic example · /, "")}</h3><p>This example stopped without a numeric eye result.</p></div><div className="monitor-history-status"><QualityIndicator status="not-assessed" label={item.session_status === "INCONCLUSIVE" ? "Inconclusive · no result" : item.measurement_quality}/><span>Both eyes · no numeric result</span></div><span className="monitor-card-arrow"><ArrowUpRight size={16}/></span></article></TiltCard>)}</div>}
      </section>
      <section className="monitor-grid-sections">
        <section className="monitor-panel trend-panel"><div className="monitor-section-heading"><div><p className="monitor-kicker">02 / VISUAL PERFORMANCE</p><h2>Eye-specific trend</h2></div><Activity size={19}/></div>
          <p className="monitor-panel-intro">Backend-recorded pilot thresholds are shown separately for each eye when they exist.</p>
          {trends?.numeric_measurements_available && allPoints.length ? <><ResponsiveChartContainer label="Synthetic demonstration logMAR trend"><svg viewBox="0 0 760 260" role="img" aria-label="Synthetic demo visual acuity threshold trend, not clinically validated"><path d="M52 30H735M52 90H735M52 150H735M52 210H735" className="monitor-chart-grid"/><text x="10" y="36">0.0</text><text x="10" y="96">0.5</text><text x="10" y="156">1.0</text><text x="10" y="216">1.5</text>{[trends.right_eye, trends.left_eye].map((series, i) => series.length > 1 && <polyline key={i} points={series.map((p, n) => `${70 + n * (620 / Math.max(series.length - 1, 1))},${210 - p.value * 120}`).join(" ")} className={i === 0 ? "monitor-right-line" : "monitor-left-line"}/>)}<text x="52" y="246">Earlier</text><text x="690" y="246">Later</text></svg></ResponsiveChartContainer><p className="monitor-chart-legend"><span>Right eye</span><span>Left eye</span> · Experimental logMAR pilot values · not clinically validated</p></> : <div className="monitor-trend-empty"><div className="monitor-empty-orbit"><Eye size={30}/></div><h3>No visual-performance trend is available</h3><p>{trends?.unavailable_reason ?? "This demo archive deliberately contains no numeric eye measurements. IRIS will not create values to fill a chart."}</p><p>Real guest reports remain private to the guest session and are not copied into this shared demo account.</p></div>}
        </section>
        <section className="monitor-panel preference-panel"><div className="monitor-section-heading"><div><p className="monitor-kicker">03 / ACCESSIBILITY</p><h2>Reading preferences</h2></div><Sparkles size={18}/></div><p className="monitor-panel-intro">These preferences are saved to the demo account and apply to supported IRIS reading controls.</p><div className="preference-list">{preferenceOptions.map(([value, label]) => <label key={value}><input type="checkbox" checked={preferences.accessibility_preferences.includes(value)} onChange={() => togglePreference(value)}/><span>{label}</span></label>)}</div><label className="locale-control">Language<select value={preferences.locale} onChange={(event) => setPreferences((current) => ({ ...current, locale: event.target.value }))}><option value="en">English</option></select></label><button className="iris-button" disabled={saving} onClick={save}>{saving ? "Saving…" : saved ? "Saved" : "Save preferences"}</button></section>
      </section>
      <section className="monitor-section monitor-recommendations"><div className="monitor-section-heading"><div><p className="monitor-kicker">04 / CONTINUE READING</p><h2>From IRIS Insights</h2></div><Link href="/insights">All articles <ArrowUpRight size={15}/></Link></div><div className="monitor-article-grid">{articles.map((article) => <TiltCard key={article.id} href={`/insights/${article.slug}`} label={article.title}><article className="monitor-article-card"><span>{article.category?.name ?? "IRIS Insights"}</span><h3>{article.title}</h3><p>{article.summary}</p><small>Not medically reviewed · {article.reading_time_minutes} min read</small></article></TiltCard>)}</div>{!articles.length && <p className="monitor-panel-intro">No currently available articles to recommend. Visit Insights to browse the source library.</p>}</section>
      <footer className="monitor-footer"><Link href="/">IRIS · VISION CARE WITHOUT BARRIERS</Link><p>Preliminary screening is not a diagnosis or a spectacle prescription. Demo records are synthetic.</p></footer>
    </>}
  </main>;
}
