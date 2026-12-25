"use client";

import { Eye, EyeOff, FlipHorizontal2, Glasses, MoveHorizontal, SkipForward } from "lucide-react";
import type { AssessmentModuleCode } from "@iris/api-client";
import { MODULE_COPY } from "@/components/assessment/module-copy";

export function EyeCover({ eye }: { eye: "right" | "left" | "both" }) {
  return <div className="eye-cover" aria-label={eye === "both" ? "Both eyes open" : `Test the ${eye} eye, cover the other`}>
    <div data-open={eye !== "right"}>{eye !== "right" ? <Eye size={30} /> : <EyeOff size={30} />}<span>LEFT</span></div>
    <div data-open={eye !== "left"}>{eye !== "left" ? <Eye size={30} /> : <EyeOff size={30} />}<span>RIGHT</span></div>
  </div>;
}

export function ModuleIntroStep({ module, eye, index, total, busy, error, viewingDistanceMm, mirror, onBegin, onSkip }: { module: AssessmentModuleCode; eye: "right" | "left" | "both"; index: number; total: number; busy: boolean; error: string; viewingDistanceMm?: number | null; mirror?: boolean; onBegin: () => void; onSkip?: () => void }) {
  const copy = MODULE_COPY[module];
  const far = copy.distance && viewingDistanceMm ? (viewingDistanceMm / 1000).toFixed(2).replace(/\.?0+$/, "") : null;
  return <div className="assess-panel fade-in">
    <div><p className="t-label">Test {index} of {total} · {copy.title}</p><h1 className="t-display">{eye === "both" ? "Both eyes open" : `${eye === "right" ? "Right" : "Left"} eye first, cover the ${eye === "right" ? "left" : "right"}`}</h1><p className="t-body" style={{ marginTop: 10 }}>{copy.short}</p></div>
    <EyeCover eye={eye} />
    {far && <div className="alert" role="status">{mirror ? <FlipHorizontal2 size={18} /> : <MoveHorizontal size={18} />}<span><b>Move to your {far} m mark{mirror ? " and face the mirror" : ""}.</b> Letters are sized for exactly that path, so stay on the mark until this test ends.{mirror ? " The screen is drawn mirrored; read the E in the mirror and press the arrow key for the direction you see there." : ""} Keep the keyboard within reach.</span></div>}
    <div className="grid grid-2">
      <section className="card" style={{ display: "grid", gap: 10 }}><h2 className="t-subtitle">How it works</h2><ol style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 6, fontSize: ".92rem", lineHeight: 1.5 }}>{copy.instructions.map((line) => <li key={line}>{line}</li>)}</ol><p className="t-small">Respond with: {copy.response}</p></section>
      <section className="card card-muted" style={{ display: "grid", gap: 10 }}><Glasses size={20} style={{ color: "var(--accent)" }} /><h2 className="t-subtitle">Glasses and contact lenses</h2><p className="t-small">{copy.glasses}</p>{eye !== "both" && <p className="t-small">Cover the other eye with your palm or a card without pressing on it, and keep it open behind the cover.</p>}</section>
    </div>
    {error && <div className="alert alert-bad" role="alert">{error}</div>}
    <div className="assess-actions">{onSkip ? <button className="btn btn-ghost" onClick={onSkip} disabled={busy}><SkipForward size={16} />Skip this test</button> : <span />}<button className="btn btn-primary btn-lg" onClick={onBegin} disabled={busy}>{busy ? <span className="spinner" /> : "I'm ready"}</button></div>
  </div>;
}
