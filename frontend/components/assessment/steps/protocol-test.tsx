"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { ApiError, answerAssessmentItem, fetchAssessmentItem, type AssessmentItem, type AssessmentModuleCode, type AssessmentStructuredAnswer } from "@iris/api-client";
import { Stimulus } from "@/components/assessment/stimuli";
import { AmslerGridStep } from "@/components/assessment/steps/amsler-grid";
import { CameraCaptureStep } from "@/components/assessment/steps/camera-capture";
import { MODULE_COPY } from "@/components/assessment/module-copy";
import { describeError } from "@/lib/auth";

const ARROWS = { up: ArrowUp, right: ArrowRight, down: ArrowDown, left: ArrowLeft } as const;
const KEYS: Record<string, string> = { ArrowUp: "up", ArrowRight: "right", ArrowDown: "down", ArrowLeft: "left" };

/** Drives one protocol module (colour, contrast, astigmatism, Amsler, photo checks) against the assessment API. */
export function ProtocolTest({ assessmentId, module, fingerprint, checkFingerprint, onEyeChange, onFinished, onRecalibrate }: {
  assessmentId: string;
  module: AssessmentModuleCode;
  fingerprint: string;
  checkFingerprint: () => Promise<boolean>;
  onEyeChange: (eye: "right" | "left" | "both") => void;
  onFinished: () => void;
  onRecalibrate: (message: string) => void;
}) {
  const [item, setItem] = useState<AssessmentItem | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const working = useRef(false);
  const copy = MODULE_COPY[module];

  const load = useCallback(async () => {
    try {
      setItem(await fetchAssessmentItem(assessmentId, module, fingerprint));
      setError("");
    } catch (e) {
      if (e instanceof ApiError && e.code === "RECALIBRATION_REQUIRED") onRecalibrate(e.message);
      else setError(describeError(e));
    }
  }, [assessmentId, module, fingerprint, onRecalibrate]);

  useEffect(() => { let active = true; void Promise.resolve().then(() => { if (active) void load(); }); return () => { active = false; }; }, [load]);

  const answer = useCallback(async (selected: string | AssessmentStructuredAnswer) => {
    if (!item || working.current) return;
    working.current = true; setBusy(true); setError("");
    try {
      if (!(await checkFingerprint())) { onRecalibrate("Display settings changed during the test."); return; }
      const result = await answerAssessmentItem(assessmentId, module, item.item_id, selected, fingerprint);
      if (result.module_status === "COMPLETED") { onFinished(); return; }
      if (result.current_eye && result.current_eye !== item.eye) { onEyeChange(result.current_eye); return; }
      setItem(null);
      await load();
    } catch (e) {
      if (e instanceof ApiError && e.code === "RECALIBRATION_REQUIRED") onRecalibrate(e.message);
      else if (e instanceof ApiError && e.code === "OUT_OF_ORDER_TEST_RESPONSE") await load();
      else setError(describeError(e));
    } finally { working.current = false; setBusy(false); }
  }, [assessmentId, module, item, fingerprint, checkFingerprint, load, onEyeChange, onFinished, onRecalibrate]);

  useEffect(() => {
    if (!item || item.stimulus.type !== "tumbling_e") return;
    const onKey = (event: KeyboardEvent) => { const direction = KEYS[event.key]; if (direction && !event.defaultPrevented) { event.preventDefault(); void answer(direction); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [item, answer]);

  if (!item && !error) return <div className="assess-panel"><div className="skeleton" style={{ height: 420 }} /></div>;
  if (!item) return <div className="assess-panel"><div className="alert alert-bad" role="alert"><AlertTriangle size={16} />{error}</div><div className="btn-row"><button className="btn btn-secondary" onClick={() => void load()}>Retry</button></div></div>;

  const eyeLabel = item.eye === "both" ? "Both eyes" : `${item.eye === "right" ? "Right" : "Left"} eye`;
  const interactive = item.stimulus.type === "amsler_grid" || item.stimulus.type === "camera_capture";
  return <div className="assess-panel wide fade-in">
    <div className="test-head"><div><p className="t-label">{copy.title} · {eyeLabel}</p><h1 className="test-prompt">{item.prompt}</h1></div><div className="badge-row">{!interactive && <span className="badge badge-info">{item.total_steps ? `Item ${item.step} of ${item.total_steps}` : `Item ${item.step}`}</span>}{item.stimulus.type === "tumbling_e" && <span className="badge">nominal log CS {item.stimulus.nominal_log_cs.toFixed(2)}</span>}{item.stimulus.type === "amsler_grid" && <span className="badge">{item.stimulus.size_mm.toFixed(0)} mm grid · {item.stimulus.viewing_distance_mm / 10} cm</span>}</div></div>
    {item.stimulus.type === "amsler_grid" && <AmslerGridStep key={`${item.eye}-${item.item_id}`} cells={item.stimulus.cells} cssSizePx={item.stimulus.css_size_px} lineRgb={item.stimulus.line_rgb} busy={busy} onSubmit={(structured) => void answer(structured)} />}
    {item.stimulus.type === "camera_capture" && <CameraCaptureStep key={item.item_id} purpose={item.stimulus.purpose} screenFlash={item.stimulus.screen_flash} instructions={item.stimulus.instructions} busy={busy} onSubmit={(structured) => void answer(structured)} />}
    {!interactive && <div className="stimulus" data-testid="stimulus"><Stimulus stimulus={item.stimulus} /></div>}
    {item.stimulus.type === "tumbling_e" && <div className="choice-grid" role="group" aria-label="Direction of the open side">{(["up", "right", "down", "left"] as const).map((direction) => { const Icon = ARROWS[direction]; return <button key={direction} className="choice" disabled={busy} onClick={() => void answer(direction)} aria-label={`Open side points ${direction}`}><Icon size={24} /><span>{direction}</span></button>; })}</div>}
    {item.stimulus.type === "svg" && <div className="choice-grid" role="group" aria-label="Number seen">{item.choices.map((choice) => <button key={choice} className={`choice ${choice === "none" ? "" : "choice-big"}`} disabled={busy} onClick={() => void answer(choice)}>{choice === "none" ? "No number" : choice}</button>)}</div>}
    {item.stimulus.type === "clock_dial" && <div className="grid" style={{ gap: 10 }}><button className="choice" style={{ minHeight: 56 }} disabled={busy} onClick={() => void answer("uniform")}>All lines look equally dark</button><div className="clock-choices" role="group" aria-label="Darkest line position">{item.choices.filter((c) => c !== "uniform").sort((a, b) => Number(a) - Number(b)).map((hour) => <button key={hour} className="choice" disabled={busy} onClick={() => void answer(hour)} aria-label={`${hour} o'clock`}>{hour}</button>)}</div></div>}
    {error && <div className="alert alert-bad" role="alert"><AlertTriangle size={16} />{error}</div>}
    {!interactive && <p className="t-small">Item sizes and order are set by the IRIS protocol. Guess when unsure; guessing is part of the method.</p>}
  </div>;
}
