"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowUpRight, Download, Eye, Sparkles } from "lucide-react";
import {
  fetchRecommendedInsights, fetchReport, requestReportExplanationById,
  type InsightArticle, type ReportQuestion, type ReportRecord,
} from "@iris/api-client";
import { ThemeToggle } from "@/components/theme-toggle";
import { AssistantLanguageControl, useAssistantLocale } from "@/components/assistant-language";
import { ErrorState, LoadingState, QualityIndicator } from "@/components/ui-states";
import "@/app/monitor/monitor.css";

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

  return <main className="monitor-report-page">
    <header className="monitor-report-header"><Link href="/monitor">IRIS · MONITOR</Link><div><Link href="/monitor" className="monitor-report-back"><ArrowLeft size={14}/> History</Link><ThemeToggle/></div></header>
    {loading ? <LoadingState label="Retrieving your report…"/> : error ? <ErrorState title="Report unavailable" description={error} action={<div className="monitor-error-actions"><button className="iris-button" onClick={() => setLoadAttempt((current) => current + 1)}>Retry</button><Link href="/monitor">Return to Monitor</Link></div>}/> : record && <>
      <section className="report-headline"><p className="monitor-kicker">IRIS / {record.report_version}</p><h1>{String(data.title ?? "Screening report")}</h1><p>{String(data.disclaimer ?? "Preliminary screening only. Not a diagnosis or spectacle prescription.")}</p></section>
      {record.is_synthetic && <div className="report-synthetic-alert"><strong>SYNTHETIC DEMONSTRATION RECORD.</strong> This fictional workflow example is not a real examination, personal health record, or visual measurement.</div>}
      <QualityIndicator status={record.session_status === "COMPLETED" ? "warning" : "not-assessed"} label={statusLabel}/>
      <div className="report-outcome-grid">{(["right", "left"] as const).map((eye) => {
        const outcome = outcomeFor(eye);
        const value = outcome?.value;
        const unit = outcome?.unit;
        const hasValue = typeof value === "number" && typeof unit === "string";
        const label = hasValue ? `${value.toFixed(2)} ${unit}` : String(outcome?.display_label ?? "No numeric result");
        const detail = outcome?.kind === "experimental_visual_acuity_threshold" ? "Experimental optotype-size threshold, not a clinically validated acuity measurement." : outcome?.kind === "below_available_display_range" ? "The response was below the available renderable display range." : "The backend did not generate a numeric result for this eye.";
        return <section className="report-eye-card" key={eye}><span>{eye.toUpperCase()} EYE</span><h2>{label}</h2><p>{detail}</p><p>Clinical status: not validated.</p></section>;
      })}</div>
      <div className="report-metadata-grid"><section className="report-info-card"><span>MEASUREMENT QUALITY</span><b>{quality}</b><p>Engineering checks describe session conditions only, they are not clinical accuracy.</p></section><section className="report-info-card"><span>CALIBRATION</span><b>{calibrationStatus}</b><p>Viewing distance: {reportedDistance}</p></section><section className="report-info-card"><span>CLINICAL VALIDATION</span><b>{clinicalStatus.replaceAll("_", " ")}</b><p>This pilot has not been clinically validated.</p></section></div>
      <section className="report-limitations"><h2>Limitations and next steps</h2><ul>{limitations.map((item, i) => <li key={`${i}-${item}`}>{item}</li>)}</ul><p>Seek a qualified eye-care professional for concerns or changes in vision. Do not use this report to select or change glasses or contact lenses.</p></section>
      <div className="report-actions"><a href={`/api/backend/api/v1/reports/${record.report_id}/download`}><Download size={15}/> Download report</a><Link href="/scan">Start a new guest screening <ArrowUpRight size={14}/></Link></div>
      <section className="report-assistant"><div><p className="monitor-kicker">IRIS / ADAPTIVE INTELLIGENCE</p><h2>Understand this report</h2><p>Optional explanations describe backend-recorded status only. They cannot change measurements or provide a diagnosis.</p><AssistantLanguageControl locale={locale} onChange={setLocale}/></div><div className="report-questions">{questions.map(([code, label]) => <button key={code} disabled={explaining} onClick={() => void ask(code)}>{code === "relevant_education" ? <ArrowUpRight size={14}/> : <Sparkles size={14}/>} {label}</button>)}</div>{question && <div className="report-explanation" role="status"><strong>{explaining ? "Preparing a plain-language explanation…" : "Explanation"}</strong>{!explaining && <p>{explanation}</p>}</div>}</section>
      <section className="report-resources"><p className="monitor-kicker">IRIS / FURTHER READING</p><h2>Educational resources</h2><div>{articles.map((article) => <Link className="report-resource" key={article.id} href={`/insights/${article.slug}`}><span>{article.category?.name ?? "IRIS Insights"}</span><b>{article.title}</b><small>Not medically reviewed · {article.reading_time_minutes} min read</small></Link>)}</div>{!articles.length && <p className="report-resource-disclaimer">No currently available educational articles were returned.</p>}<p className="report-resource-disclaimer">IRIS Insights is educational and does not replace professional care. Review each article’s source and medical-review status.</p></section>
      <footer className="report-disclaimer"><Eye size={14}/> This report contains backend-generated results and session context. Synthetic demo examples are labelled and never merged with guest records.</footer>
    </>}
  </main>;
}
