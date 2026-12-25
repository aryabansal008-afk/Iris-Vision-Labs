"use client";

import Link from "next/link";
import { AlertTriangle, Check, Download, Eye, Info, ShieldCheck, Stethoscope } from "lucide-react";
import { assessmentDownloadHref, type AssessmentOutcome, type AssessmentResult } from "@iris/api-client";

const RELIABILITY_TEXT = {
  adequate: "The software's own checks passed. Clinical accuracy is still not validated.",
  reduced: "Some conditions were not confirmed, so treat values as rough.",
  insufficient: "Conditions or answers did not support a trustworthy screen.",
} as const;

function badgeFor(outcome: AssessmentOutcome) {
  if (outcome.reliability === "insufficient") return <span className="badge badge-bad">not interpretable</span>;
  if (outcome.flags.length) return <span className="badge badge-warn">flagged</span>;
  if (outcome.reliability === "reduced") return <span className="badge badge-warn">reduced reliability</span>;
  return <span className="badge badge-ok">no flag</span>;
}

export function ResultView({ result, assessmentId, compact = false }: { result: AssessmentResult; assessmentId: string; compact?: boolean }) {
  const level = result.reliability.overall;
  return <div className="grid" style={{ gap: 16 }}>
    <div className="result-hero">
      <section className="card">
        <p className="t-label">Screening summary</p>
        <h2 className="result-headline">{result.flags.length ? `${result.flags.length} flag${result.flags.length === 1 ? "" : "s"} raised` : "No screening flags raised"}</h2>
        <p className="t-body" style={{ marginTop: 10 }}>{result.disclaimer}</p>
        <ul className="flag-list" style={{ marginTop: 16 }}>
          {result.flags.length === 0 && <li><Check size={16} style={{ color: "var(--ok)" }} />Nothing in these screens suggested a problem. This does not rule one out.</li>}
          {result.flags.map((flag) => <li key={flag.code}><AlertTriangle size={16} />{flag.text}</li>)}
        </ul>
      </section>
      <section className="card reliability">
        <p className="t-label">Reliability</p>
        <div className="reliability-meter" data-level={level} role="img" aria-label={`Reliability ${level}`}><i /><i /><i /></div>
        <p className="t-subtitle" style={{ textTransform: "capitalize" }}>{level}</p>
        <p className="t-small">{RELIABILITY_TEXT[level]}</p>
        {result.reliability.notes.length > 0 && <ul className="list-plain" style={{ marginTop: 6 }}>{result.reliability.notes.map((note) => <li key={note}><Info size={14} />{note}</li>)}</ul>}
        <div className="divider" />
        <dl className="result-context">
          <div><dt>Calibration</dt><dd>{result.calibration.status ?? "unknown"}</dd></div>
          <div><dt>Near distance</dt><dd>{result.calibration.viewing_distance_mm ? `${Math.round(result.calibration.viewing_distance_mm / 10)} cm` : "not recorded"}</dd></div>
          <div><dt>Camera check</dt><dd>{result.calibration.position_monitoring.replace("_", " ")}</dd></div>
          <div><dt>Clinical validation</dt><dd>not validated</dd></div>
        </dl>
      </section>
    </div>

    <section className="card">
      <div className="card-head"><div><p className="t-label">Test by test</p><h3 className="t-title">What each screen found</h3></div></div>
      <div className="module-results">
        {result.modules.map((module) => <article key={module.module} className="module-result card card-muted" style={{ padding: 20 }}>
          <div className="card-head" style={{ marginBottom: 6 }}><h4 className="t-subtitle">{module.title}</h4><span className={`badge ${module.status === "completed" ? "badge-solid" : ""}`}>{module.status}</span></div>
          {module.outcomes.length === 0 && <p className="t-small">This test was skipped.</p>}
          {module.outcomes.map((outcome) => <div className="outcome-row" key={`${module.module}-${outcome.eye}`}>
            <b>{outcome.eye === "both" ? "Both eyes" : `${outcome.eye} eye`}</b>
            <div>{outcome.value !== null && outcome.unit ? <><span className="outcome-value">{outcome.value} {outcome.unit.replaceAll("_", " ")}</span><p className="t-small">{outcome.label}</p></> : <span className="outcome-value" style={{ fontSize: ".95rem" }}>{outcome.label}</span>}</div>
            {badgeFor(outcome)}
          </div>)}
          {!compact && module.report_id && <Link className="btn btn-ghost btn-sm" href={`/reports/${module.report_id}`} style={{ marginTop: 8 }}>Acuity detail report</Link>}
        </article>)}
      </div>
    </section>

    <div className="grid grid-2">
      <section className="card">
        <div className="card-head"><div><p className="t-label">What to do next</p><h3 className="t-title">Recommendations</h3></div><Stethoscope size={20} /></div>
        <ul className="rec-list">{result.recommendations.map((rec) => <li key={rec.code} data-urgency={rec.urgency}>{rec.urgency === "urgent_if_present" || rec.urgency === "prompt" ? <AlertTriangle size={16} /> : rec.urgency === "routine" ? <Check size={16} /> : <Eye size={16} />}<span>{rec.text}</span></li>)}</ul>
      </section>
      <section className="card">
        <div className="card-head"><div><p className="t-label">Read before acting</p><h3 className="t-title">Limitations</h3></div><ShieldCheck size={20} /></div>
        <ul className="list-plain">{result.limitations.map((item) => <li key={item}><Info size={14} />{item}</li>)}</ul>
      </section>
    </div>

    <div className="result-actions no-print">
      <a className="btn btn-primary" href={assessmentDownloadHref(assessmentId)} target="_blank" rel="noreferrer"><Download size={16} />Open printable report</a>
      <button type="button" className="btn btn-secondary" onClick={() => window.print()}>Print this page</button>
      <span className="t-small">Generated {new Date(result.generated_at).toLocaleString()}</span>
    </div>
  </div>;
}
