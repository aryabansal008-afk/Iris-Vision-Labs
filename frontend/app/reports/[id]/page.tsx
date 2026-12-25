"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, Download, Info, ShieldCheck, Sparkles } from "lucide-react";
import {
  fetchRecommendedInsights, fetchReport, requestReportExplanationById,
  type InsightArticle, type ReportQuestion, type ReportRecord,
} from "@iris/api-client";
import { AssistantLanguageControl, useAssistantLocale } from "@/components/assistant-language";
import { ErrorState, LoadingState, QualityIndicator } from "@/components/ui-states";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

const questions: Array<[ReportQuestion, string]> = [
  ["visual_acuity_meaning", "What does visual acuity mean?"],
  ["why_inconclusive", "Why was my result inconclusive?"],
  ["why_repeat", "Why should I repeat the examination?"],
  ["relevant_education", "Show relevant educational resources"],
];

export default function ReportPage() {
  const params = useParams<{ id: string }>();
  const [record, setRecord] = useState<ReportRecord | null>(null);
  const [articles, setArticles] = useState<InsightArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [question, setQuestion] = useState<ReportQuestion | null>(null);
  const [explanation, setExplanation] = useState("");
  const [explaining, setExplaining] = useState(false);
  const [locale, setLocale] = useAssistantLocale();
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 20_000);
    setLoading(true);
    setError("");
    fetchReport(params.id, { signal: controller.signal })
      .then(async (r) => {
        const a = await fetchRecommendedInsights({ limit: 3 }, { signal: controller.signal }).catch(() => []);
        if (active) { setRecord(r); setArticles(a); }
      })
      .catch(() => { if (active) setError(controller.signal.aborted
        ? "The report service did not respond in time. Retry when your connection is ready."
        : "This report is unavailable for the current session. It may have expired or belong to another session."); })
      .finally(() => { window.clearTimeout(timeout); if (active) setLoading(false); });
    return () => { active = false; window.clearTimeout(timeout); controller.abort(); };
  }, [params.id, loadAttempt]);

  const data = record?.report ?? {};
  const outcomes = (Array.isArray(data.outcomes) ? data.outcomes : []) as Array<Record<string, unknown>>;
  const limitations = Array.isArray(data.limitations) ? data.limitations.filter((item): item is string => typeof item === "string") : [];
  const outcomeFor = (eye: "right" | "left") => outcomes.find((outcome) => outcome.eye === eye);
  const ask = async (code: ReportQuestion) => {
    if (!record) return;
    setQuestion(code); setExplaining(true); setExplanation("");
    try { const response = await requestReportExplanationById(record.report_id, code, locale, ["plain_language", "short_steps"]); setExplanation(response.message); }
    catch { setExplanation("Plain-language assistance is unavailable. The screening report and its backend-generated result remain unchanged. Review the limitations and linked educational resources below."); }
    finally { setExplaining(false); }
  };
  const clinicalStatus = String(data.clinical_accuracy ?? "not_validated");
  const calibrationStatus = String(data.calibration_status ?? "not recorded");
  const quality = String(data.measurement_quality ?? "not assessed");
  const distance = data.reported_viewing_distance_mm ?? data.viewing_distance_mm;
  const reportedDistance = typeof distance === "number" ? `${distance} mm · user-reported` : "Not available";
  const statusLabel = useMemo(() => record?.session_status === "INCONCLUSIVE" ? "Inconclusive · no numeric result" : "Preliminary screening", [record?.session_status]);

  return <>
    <a href="#main" className="skip-link">Skip to content</a>
    <SiteHeader />
    <main id="main" className="container report-page">
      <Link href="/monitor" className="link-arrow back-link"><ArrowLeft size={15} aria-hidden="true" />Monitor history</Link>
      {loading ? <LoadingState label="Retrieving your report…" />
        : error ? <ErrorState title="Report unavailable" description={error} action={<div className="btn-row"><button type="button" className="btn btn-primary" onClick={() => setLoadAttempt((current) => current + 1)}>Retry</button><Link href="/monitor" className="btn btn-ghost">Return to Monitor</Link></div>} />
        : record && <>
          <header className="app-header report-headline">
            <div><p className="t-label">IRIS · {record.report_version}</p><h1 className="t-display">{String(data.title ?? "Screening report")}</h1><p className="t-body">{String(data.disclaimer ?? "Preliminary screening only. Not a diagnosis or spectacle prescription.")}</p></div>
            <QualityIndicator status={record.session_status === "COMPLETED" ? "warning" : "not-assessed"} label={statusLabel} />
          </header>
          {record.is_synthetic && <div className="alert alert-warn report-synthetic-alert"><ShieldCheck size={16} aria-hidden="true" /><span><strong>Synthetic demonstration record.</strong> This fictional workflow example is not a real examination, personal health record, or visual measurement.</span></div>}
          <div className="grid grid-2 report-outcome-grid">{(["right", "left"] as const).map((eye) => {
            const outcome = outcomeFor(eye);
            const value = outcome?.value;
            const unit = outcome?.unit;
            const hasValue = typeof value === "number" && typeof unit === "string";
            const label = hasValue ? `${value.toFixed(2)} ${unit}` : String(outcome?.display_label ?? "No numeric result");
            const detail = outcome?.kind === "experimental_visual_acuity_threshold" ? "Experimental optotype-size threshold, not a clinically validated acuity measurement." : outcome?.kind === "below_available_display_range" ? "The response was below the available renderable display range." : "The backend did not generate a numeric result for this eye.";
            return <section className="card report-eye-card" key={eye}><p className="t-label">{eye} eye</p><h2 className="result-headline">{label}</h2><p className="t-small" style={{ marginTop: 10 }}>{detail}</p><p className="t-meta" style={{ marginTop: 10 }}>Clinical status: not validated.</p></section>;
          })}</div>
          <section className="stat-row report-metadata-grid" aria-label="Report context">
            <div className="stat report-info-card"><span className="t-label">Measurement quality</span><b style={{ fontSize: "1.2rem", lineHeight: 1.4, textTransform: "capitalize" }}>{quality.replaceAll("_", " ")}</b><span>Engineering checks describe session conditions only, not clinical accuracy.</span></div>
            <div className="stat report-info-card"><span className="t-label">Calibration</span><b style={{ fontSize: "1.2rem", lineHeight: 1.4, textTransform: "capitalize" }}>{calibrationStatus}</b><span>Viewing distance: {reportedDistance}</span></div>
            <div className="stat report-info-card"><span className="t-label">Clinical validation</span><b style={{ fontSize: "1.2rem", lineHeight: 1.4, textTransform: "capitalize" }}>{clinicalStatus.replaceAll("_", " ")}</b><span>This pilot has not been clinically validated.</span></div>
            <div className="stat report-info-card"><span className="t-label">Session</span><b style={{ fontSize: "1.2rem", lineHeight: 1.4, textTransform: "capitalize" }}>{record.session_status.toLowerCase()}</b><span>{record.is_synthetic ? "Synthetic example" : "Recorded session"}</span></div>
          </section>
          <div className="grid grid-2 app-section">
            <section className="card report-limitations"><div className="card-head"><div><p className="t-label">Read before acting</p><h2 className="t-title">Limitations and next steps</h2></div><Info size={18} aria-hidden="true" /></div><ul className="list-plain">{limitations.map((item, i) => <li key={`${i}-${item}`}><Info size={14} aria-hidden="true" />{item}</li>)}</ul><p className="t-small" style={{ marginTop: 16 }}>Seek a qualified eye-care professional for concerns or changes in vision. Do not use this report to select or change glasses or contact lenses.</p></section>
            <section className="card report-assistant"><p className="t-label">IRIS · Adaptive Intelligence</p><h2 className="t-title" style={{ marginTop: 8 }}>Understand this report</h2><p className="t-small" style={{ marginTop: 8 }}>Optional explanations describe backend-recorded status only. They cannot change measurements or provide a diagnosis.</p><AssistantLanguageControl locale={locale} onChange={setLocale} /><div className="report-questions">{questions.map(([code, label]) => <button type="button" key={code} className="btn btn-secondary btn-sm" disabled={explaining} onClick={() => void ask(code)}>{code === "relevant_education" ? <ArrowUpRight size={14} /> : <Sparkles size={14} />}{label}</button>)}</div>{question && <div className="alert report-explanation" role="status"><div><strong>{explaining ? "Preparing a plain-language explanation…" : "Explanation"}</strong>{!explaining && <p>{explanation}</p>}</div></div>}</section>
          </div>
          <div className="result-actions report-actions"><a className="btn btn-primary" href={`/api/backend/api/v1/reports/${record.report_id}/download`}><Download size={15} />Download report</a><Link href="/assess" className="btn btn-secondary">Start a new screening<ArrowUpRight size={14} /></Link></div>
          <section className="app-section report-resources" aria-labelledby="resources-title">
            <div className="app-section-head"><div><p className="t-label">Further reading</p><h2 id="resources-title" className="t-title">Educational resources</h2></div><Link href="/insights" className="link-arrow">All articles<ArrowUpRight size={15} aria-hidden="true" /></Link></div>
            {articles.length ? <div className="reading-grid">{articles.map((article) => <Link className="card card-link reading-card report-resource" key={article.id} href={`/insights/${article.slug}`}><div className="reading-top"><span className="badge badge-info">{article.category?.name ?? "IRIS Insights"}</span></div><h3 className="t-title reading-title">{article.title}</h3><div className="reading-foot"><span className="t-meta">Not medically reviewed · {article.reading_time_minutes} min read</span><ArrowUpRight size={17} aria-hidden="true" /></div></Link>)}</div> : <p className="t-small report-resource-disclaimer">No currently available educational articles were returned.</p>}
            <p className="t-meta report-resource-disclaimer">IRIS Insights is educational and does not replace professional care. Review each article’s source and medical-review status.</p>
          </section>
          <p className="t-meta report-disclaimer">This report contains backend-generated results and session context. Synthetic demo examples are labelled and never merged with guest records.</p>
        </>}
    </main>
    <SiteFooter />
  </>;
}
