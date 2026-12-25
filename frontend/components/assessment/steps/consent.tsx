"use client";

import { ShieldCheck } from "lucide-react";

export function ConsentStep({ copy, busy, error, onAccept, onDecline }: { copy: string; busy: boolean; error: string; onAccept: () => void; onDecline: () => void }) {
  return <div className="assess-panel fade-in">
    <div><p className="t-label">Step 1 · Consent</p><h1 className="t-display">Before we begin</h1></div>
    <section className="card" style={{ display: "grid", gap: 12 }}>
      <ShieldCheck size={22} style={{ color: "var(--accent)" }} />
      <p className="t-body" style={{ color: "var(--foreground)" }}>{copy || "IRIS records your answers and calibration values to produce a preliminary screening summary. It is not a diagnosis or a prescription."}</p>
      <ul className="list-plain">
        <li><ShieldCheck size={14} />Camera frames and face landmarks never leave your browser; only an aggregate position summary is sent.</li>
        <li><ShieldCheck size={14} />Your answers, calibration values and scored results are stored with this session or your account.</li>
        <li><ShieldCheck size={14} />You can stop at any time. Stopping never produces a made-up result.</li>
      </ul>
    </section>
    {error && <div className="alert alert-bad" role="alert">{error}</div>}
    <div className="assess-actions"><button className="btn btn-ghost" onClick={onDecline} disabled={busy}>Not now</button><button className="btn btn-primary btn-lg" onClick={onAccept} disabled={busy}>{busy ? <span className="spinner" /> : "I understand and agree"}</button></div>
  </div>;
}
