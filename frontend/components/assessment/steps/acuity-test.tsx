"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, EyeOff } from "lucide-react";
import { ApiError, checkExaminationQuality, completeExamination, fetchExamination, fetchNextExaminationTrial, startExamination, submitExaminationResponse, type ExamTrial } from "@iris/api-client";
import { TumblingE } from "@/components/assessment/stimuli";
import { describeError } from "@/lib/auth";
import type { PositionMonitorSummary } from "@/lib/examination/device";
import { INTER_STIMULUS_MS, pause } from "@/lib/examination/timing";

const ARROWS = { up: ArrowUp, right: ArrowRight, down: ArrowDown, left: ArrowLeft } as const;
const KEYS: Record<string, "up" | "right" | "down" | "left"> = { ArrowUp: "up", ArrowRight: "right", ArrowDown: "down", ArrowLeft: "left" };

/**
 * Drives the backend-owned visual acuity staircase for the assessment's acuity child
 * examination through the existing /examinations endpoints.
 */
export function AcuityTest({ examId, title, mirror, viewingDistanceMm, fingerprint, checkFingerprint, cameraSummary, onEyeChange, onFinished, onRecalibrate }: {
  examId: string;
  title: string;
  /** Render the whole test mirrored so its reflection in a mirror reads correctly. */
  mirror: boolean;
  viewingDistanceMm: number | null;
  fingerprint: string;
  checkFingerprint: () => Promise<boolean>;
  cameraSummary: () => PositionMonitorSummary | null;
  onEyeChange: (eye: "right" | "left") => void;
  onFinished: (status: "COMPLETED" | "INCONCLUSIVE") => void;
  onRecalibrate: (message: string) => void;
}) {
  const [trial, setTrial] = useState<ExamTrial | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [blank, setBlank] = useState(false);
  const [phase, setPhase] = useState<"starting" | "testing" | "finishing">("starting");
  const working = useRef(false);

  const finish = useCallback(async () => {
    setPhase("finishing");
    const camera = cameraSummary();
    const quality = await checkExaminationQuality(examId, fingerprint, {
      camera_access_granted: !!camera?.cameraAccessGranted,
      camera_relative_position_stable: !!camera?.cameraRelativePositionStable,
      camera_face_present_fraction: camera?.cameraFacePresentFraction ?? 0,
      camera_exposure_in_band: !!camera?.cameraExposureInBand,
    });
    if (quality.status === "pass") { await completeExamination(examId); onFinished("COMPLETED"); return; }
    if (quality.session_status === "RECALIBRATION_REQUIRED") { onRecalibrate("The acuity test's quality check requires a fresh calibration."); return; }
    onFinished("INCONCLUSIVE");
  }, [examId, fingerprint, cameraSummary, onFinished, onRecalibrate]);

  const loadTrial = useCallback(async () => {
    try {
      const exam = await fetchExamination(examId);
      if (exam.status === "READY") {
        await startExamination(examId, fingerprint);
      } else if (exam.status === "VALIDATING") { await finish(); return; }
      else if (exam.status === "COMPLETED") { onFinished("COMPLETED"); return; }
      else if (exam.status === "INCONCLUSIVE") { onFinished("INCONCLUSIVE"); return; }
      else if (exam.status === "RECALIBRATION_REQUIRED") { onRecalibrate("The acuity test needs a fresh calibration."); return; }
      setTrial(await fetchNextExaminationTrial(examId, fingerprint));
      setPhase("testing");
      setError("");
    } catch (e) {
      if (e instanceof ApiError && e.code === "RECALIBRATION_REQUIRED") onRecalibrate(e.message);
      else setError(describeError(e));
    }
  }, [examId, fingerprint, finish, onFinished, onRecalibrate]);

  useEffect(() => { let active = true; void Promise.resolve().then(() => { if (active) void loadTrial(); }); return () => { active = false; }; }, [loadTrial]);

  const answer = useCallback(async (direction: "up" | "right" | "down" | "left" | "cannot_see") => {
    if (!trial || working.current) return;
    working.current = true; setBusy(true); setBlank(true); setError("");
    try {
      if (!(await checkFingerprint())) { onRecalibrate("Display settings changed during the test."); return; }
      // One request per answer: the server returns the next trial with the answer. It runs
      // during the inter-stimulus blank, so the two overlap instead of adding up.
      const [result] = await Promise.all([
        submitExaminationResponse(examId, trial.trial_id, direction, fingerprint),
        pause(INTER_STIMULUS_MS),
      ]);
      const status = result.exam.status;
      if (status === "TESTING_RIGHT_EYE" || status === "TESTING_LEFT_EYE") {
        if (result.exam.current_eye && result.exam.current_eye !== trial.eye) { setTrial(null); onEyeChange(result.exam.current_eye); return; }
        setTrial(result.next_trial ?? await fetchNextExaminationTrial(examId, fingerprint));
      } else if (status === "VALIDATING") { setTrial(null); await finish(); }
      else if (status === "INCONCLUSIVE") { setTrial(null); onFinished("INCONCLUSIVE"); }
    } catch (e) {
      if (e instanceof ApiError && e.code === "RECALIBRATION_REQUIRED") onRecalibrate(e.message);
      else setError(describeError(e));
    } finally { working.current = false; setBusy(false); setBlank(false); }
  }, [trial, examId, fingerprint, checkFingerprint, finish, onEyeChange, onFinished, onRecalibrate]);

  useEffect(() => {
    if (!trial) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const direction = KEYS[event.key];
      if (direction && trial.choices.includes(direction)) { event.preventDefault(); void answer(direction); }
      else if (event.key === "n" || event.key === "N") { event.preventDefault(); void answer("cannot_see"); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [trial, answer]);

  if (error) return <div className="assess-panel"><div className="alert alert-bad" role="alert"><AlertTriangle size={16} />{error}</div><div className="btn-row"><button className="btn btn-secondary" onClick={() => void loadTrial()}>Retry</button></div></div>;
  if (!trial) return <div className="assess-panel"><p className="t-label">{phase === "finishing" ? "Checking the quality of this test…" : "Preparing the next letter…"}</p><div className="skeleton" style={{ height: 420 }} /></div>;
  const distanceLabel = viewingDistanceMm ? (viewingDistanceMm >= 1000 ? `${(viewingDistanceMm / 1000).toFixed(viewingDistanceMm % 1000 ? 2 : 0)} m` : `${Math.round(viewingDistanceMm / 10)} cm`) : null;
  return <div className={mirror ? "assess-panel wide assess-mirror" : "assess-panel wide fade-in"} data-mirror={mirror || undefined}>
    <div className="test-head"><div><p className="t-label">{title} · {trial.eye === "right" ? "Right" : "Left"} eye</p><h1 className="test-prompt">Which way does the open side of the E point?</h1></div><div className="badge-row"><span className="badge badge-info">Trial {trial.step}</span><span className="badge">logMAR {trial.logmar.toFixed(1)}</span>{distanceLabel && <span className="badge">{distanceLabel}{mirror ? " via mirror" : ""}</span>}</div></div>
    <div className="stimulus" data-testid="stimulus" data-blank={blank || undefined} aria-label="Tumbling E"><TumblingE key={trial.trial_id} orientation={trial.orientation} heightPx={trial.css_height_px} strokePx={trial.stroke_width_css_px} /></div>
    <div className="choice-grid" role="group" aria-label="Direction of the open side" style={{ maxWidth: 560, margin: "0 auto", width: "100%" }}>{trial.choices.map((direction) => { const Icon = ARROWS[direction]; return <button key={direction} className="choice" disabled={busy} onClick={() => void answer(direction)} aria-label={`Open side points ${direction}`}><Icon size={24} /><span>{direction}</span></button>; })}</div>
    <button className="choice choice-cannot-see" style={{ maxWidth: 560, margin: "0 auto" }} disabled={busy} onClick={() => void answer("cannot_see")} aria-keyshortcuts="N"><EyeOff size={20} aria-hidden="true" /><span>I can&rsquo;t see the letter</span><kbd aria-hidden="true">N</kbd></button>
    <p className="t-small">Press the matching arrow key (↑ → ↓ ←) or a button. All four directions are always possible. If you can make out any shape, guess; if the letter is just a blur or a blank, choose &ldquo;I can&rsquo;t see the letter&rdquo; (N), which counts as a miss. Letter size follows the IRIS staircase{mirror ? "; the screen is drawn mirrored so its reflection reads correctly" : ""}; the camera does not measure distance.</p>
  </div>;
}
