"use client";

import Link from "next/link";
import { useState } from "react";
import { Camera, Check, Clock3, Eye, Ruler, ShieldCheck } from "lucide-react";
import type { AssessmentModuleCode } from "@iris/api-client";
import { DEFAULT_MODULES, MODULE_COPY, MODULE_ORDER } from "@/components/assessment/module-copy";

export function IntroStep({ busy, error, onStart, isGuest }: { busy: boolean; error: string; onStart: (modules: AssessmentModuleCode[]) => void; isGuest: boolean }) {
  const [selected, setSelected] = useState<AssessmentModuleCode[]>(DEFAULT_MODULES);
  const toggle = (module: AssessmentModuleCode) =>
    setSelected((current) => MODULE_ORDER.filter((m) => (m === module ? !current.includes(m) : current.includes(m))));
  const needsDistance = selected.includes("distance_visual_acuity");
  const needsCamera = selected.some((m) => MODULE_COPY[m].camera);
  return <div className="assess-panel fade-in">
    <div><p className="t-label">Vision assessment</p><h1 className="t-display">A guided check of your vision</h1><p className="t-body" style={{ marginTop: 10 }}>IRIS scores every answer on its server and tells you plainly when a result is not reliable. It is a screening, not an eye examination. Choose the parts you want to run.</p></div>
    <ul className="module-list" aria-label="Tests in this assessment">
      {MODULE_ORDER.map((module) => {
        const copy = MODULE_COPY[module];
        const on = selected.includes(module);
        return <li key={module} data-on={on}>{copy.camera ? <Camera size={18} /> : <Eye size={18} />}<div><b>{copy.title}</b><small>{copy.short} · {copy.minutes}{copy.perEye ? " · each eye" : " · both eyes"}{copy.camera ? " · camera" : ""}{copy.distance ? " · from a distance" : ""}</small></div><label className="badge" style={{ cursor: "pointer" }}><input type="checkbox" checked={on} onChange={() => toggle(module)} style={{ marginRight: 6 }} />{on ? "included" : "skipped"}</label></li>;
      })}
    </ul>
    <div className="grid grid-3">
      <div className="card card-muted" style={{ padding: 16 }}><Ruler size={18} style={{ color: "var(--accent)" }} /><p className="t-small" style={{ marginTop: 8 }}>A ruler for the screen and a tape measure for your seat{needsDistance ? ", plus a clear 1.5–6 m line to the screen (a mirror can fold it)" : ""}. Measurements, not guesses, set the letter sizes.</p></div>
      <div className="card card-muted" style={{ padding: 16 }}><Clock3 size={18} style={{ color: "var(--accent)" }} /><p className="t-small" style={{ marginTop: 8 }}>About {Math.max(5, selected.length * 3)}–{Math.max(8, selected.length * 4)} minutes. You can stop at any time; unfinished tests are marked, never invented.</p></div>
      <div className="card card-muted" style={{ padding: 16 }}><ShieldCheck size={18} style={{ color: "var(--accent)" }} /><p className="t-small" style={{ marginTop: 8 }}>{needsCamera ? "The photo checks measure a few numbers inside each eye on your device. No photo is uploaded or kept." : "Camera use is optional and local. It helps IRIS notice if you move, nothing more."}</p></div>
    </div>
    {isGuest && <div className="alert"><Check size={16} /><span>You are a guest. Results stay in this browser session until you <Link href="/register">create an account</Link> or <Link href="/login">sign in</Link>, which saves them.</span></div>}
    {error && <div className="alert alert-bad" role="alert">{error}</div>}
    <div className="assess-actions"><span className="t-small">Laptop or desktop with a landscape screen required.</span><button className="btn btn-primary btn-lg" disabled={busy || selected.length === 0} onClick={() => onStart(selected)}>{busy ? <span className="spinner" /> : "Begin"}</button></div>
  </div>;
}
