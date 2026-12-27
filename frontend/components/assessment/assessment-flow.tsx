"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, CircleX, Eye } from "lucide-react";
import {
  ApiError,
  calibrateAssessment,
  cancelAssessment,
  completeAssessment,
  consentToAssessment,
  createAssessment,
  fetchAssessment,
  listAssessments,
  skipAssessmentModule,
  startAssessmentModule,
  type Assessment,
  type AssessmentModuleCode,
  type AssessmentModuleState,
  type ExamCalibration,
} from "@iris/api-client";
import { AccessibleDialog } from "@/components/accessible-dialog";
import { IntroStep } from "@/components/assessment/steps/intro";
import { ConsentStep } from "@/components/assessment/steps/consent";
import { DeviceStep, type CameraHandle } from "@/components/assessment/steps/device";
import { CalibrationStep } from "@/components/assessment/steps/calibration";
import { ModuleIntroStep } from "@/components/assessment/steps/module-intro";
import { ProtocolTest } from "@/components/assessment/steps/protocol-test";
import { AcuityTest } from "@/components/assessment/steps/acuity-test";
import { describeError, ensureGuestSession, useAuth } from "@/lib/auth";
import { deviceConfigurationFingerprint, readBrowserGeometry } from "@/lib/examination/device";

type Stage =
  | { kind: "loading" }
  | { kind: "intro" }
  | { kind: "consent" }
  | { kind: "device" }
  | { kind: "calibration"; reasons: string[]; message: string }
  | { kind: "module-intro"; module: AssessmentModuleCode; eye: "right" | "left" | "both" }
  | { kind: "testing"; module: AssessmentModuleCode }
  | { kind: "processing" }
  | { kind: "fatal"; message: string };

const STORAGE_KEY = "iris-assessment-id";
const TERMINAL = new Set(["COMPLETED", "INCONCLUSIVE", "CANCELLED", "SKIPPED"]);
const STEPS = [["consent", "Consent"], ["device", "Device"], ["calibration", "Calibrate"], ["tests", "Tests"], ["result", "Result"]] as const;

function firstEye(state: AssessmentModuleState): "right" | "left" | "both" {
  return (state.current_eye ?? state.lateralities[0] ?? "right") as "right" | "left" | "both";
}

export function AssessmentFlow() {
  const router = useRouter();
  const auth = useAuth();
  const [stage, setStage] = useState<Stage>({ kind: "loading" });
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [exitOpen, setExitOpen] = useState(false);
  const camera = useRef<CameraHandle | null>(null);
  const fingerprint = assessment?.configuration_fingerprint ?? "";

  const cameraSummary = useCallback(() => camera.current?.snapshot() ?? null, []);
  const stopCamera = useCallback(() => { camera.current?.stop(); camera.current = null; }, []);
  useEffect(() => () => { camera.current?.stop(); }, []);

  const checkFingerprint = useCallback(async () => {
    try { return (await deviceConfigurationFingerprint(readBrowserGeometry())) === fingerprint; } catch { return false; }
  }, [fingerprint]);

  const remember = (next: Assessment | null) => {
    setAssessment(next);
    if (next) window.sessionStorage.setItem(STORAGE_KEY, next.id); else window.sessionStorage.removeItem(STORAGE_KEY);
  };

  /** Decide the next screen from the backend's view of the assessment. */
  const route = useCallback(async (next: Assessment) => {
    remember(next);
    if (next.status === "CREATED") { setStage({ kind: "consent" }); return; }
    if (next.status === "CONSENTED") { setStage({ kind: "device" }); return; }
    if (next.status === "COMPLETED") { window.sessionStorage.removeItem(STORAGE_KEY); router.replace(`/results/${next.id}`); return; }
    if (next.status === "CANCELLED" || next.status === "EXPIRED") { window.sessionStorage.removeItem(STORAGE_KEY); setAssessment(null); setStage({ kind: "intro" }); return; }
    // CALIBRATED or IN_PROGRESS
    let same = false;
    try { same = (await deviceConfigurationFingerprint(readBrowserGeometry())) === next.configuration_fingerprint; } catch { same = false; }
    if (!same) { setStage({ kind: "calibration", reasons: [], message: "The display or window changed since calibration. Please calibrate again; your consent is kept." }); return; }
    const pending = next.modules.find((m) => !TERMINAL.has(m.status));
    if (!pending) { setStage({ kind: "processing" }); return; }
    setStage({ kind: "module-intro", module: pending.module, eye: firstEye(pending) });
  }, [router]);

  // Resume on load: session storage first, then any in-progress assessment on the account.
  useEffect(() => {
    if (auth.status === "loading") return;
    let active = true;
    (async () => {
      try {
        // No guest session is created just for opening Scan: resuming only reads what an
        // existing session or account already has, and a fresh visitor goes straight to the
        // intro. The guest session starts when they press Begin (see `begin`).
        const stored = window.sessionStorage.getItem(STORAGE_KEY);
        let found: Assessment | null = null;
        if (stored) found = await fetchAssessment(stored).catch(() => null);
        if (!found) {
          const list = await listAssessments().catch(() => null);
          if (list?.in_progress) found = await fetchAssessment(list.in_progress.id).catch(() => null);
        }
        if (!active) return;
        if (found) await route(found); else setStage({ kind: "intro" });
      } catch (e) {
        if (active) setStage({ kind: "fatal", message: describeError(e, "IRIS could not start an assessment session.") });
      }
    })();
    return () => { active = false; };
  }, [auth.status, route]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true); setError("");
    try { await action(); } catch (e) { setError(describeError(e)); } finally { setBusy(false); }
  };

  const begin = (modules: AssessmentModuleCode[]) => run(async () => {
    await ensureGuestSession();
    const created = await createAssessment({ modules, device_class: "laptop" });
    await route(created.assessment);
  });
  const accept = () => run(async () => { if (!assessment) return; await route((await consentToAssessment(assessment.id, true)).assessment); });
  const decline = () => run(async () => { if (assessment) await consentToAssessment(assessment.id, false).catch(() => undefined); remember(null); setStage({ kind: "intro" }); });
  const deviceDone = (handle: CameraHandle | null) => { camera.current = handle; setStage({ kind: "calibration", reasons: [], message: "" }); };
  const calibrate = (payload: ExamCalibration) => run(async () => {
    if (!assessment) return;
    const outcome = await calibrateAssessment(assessment.id, payload);
    if (outcome.status === "passed") { await route(outcome.assessment); return; }
    if (outcome.status === "unsupported") { stopCamera(); setStage({ kind: "fatal", message: "This display cannot show the letter sizes the protocol needs at the distances entered. Try a larger or higher-resolution screen, or a shorter distance path." }); return; }
    setStage({ kind: "calibration", reasons: outcome.reasons, message: "" });
  });
  const beginModule = (module: AssessmentModuleCode) => run(async () => {
    if (!assessment) return;
    const state = assessment.modules.find((m) => m.module === module);
    if (state?.engine === "assessment" && state.status === "READY") remember((await startAssessmentModule(assessment.id, module)).assessment);
    setStage({ kind: "testing", module });
  });
  const skipModule = (module: AssessmentModuleCode) => run(async () => { if (!assessment) return; await route((await skipAssessmentModule(assessment.id, module)).assessment); });
  const moduleFinished = useCallback(() => { if (!assessment) return; void fetchAssessment(assessment.id).then(route).catch((e) => setError(describeError(e))); }, [assessment, route]);
  const recalibrate = useCallback((message: string) => { setStage({ kind: "calibration", reasons: [], message }); }, []);
  const eyeChange = useCallback((module: AssessmentModuleCode) => (eye: "right" | "left" | "both") => setStage({ kind: "module-intro", module, eye }), []);

  useEffect(() => {
    if (stage.kind !== "processing" || !assessment) return;
    let active = true;
    completeAssessment(assessment.id).then((result) => {
      if (!active) return;
      stopCamera();
      window.sessionStorage.removeItem(STORAGE_KEY);
      router.replace(`/results/${result.assessment_id}`);
    }).catch((e) => {
      if (!active) return;
      if (e instanceof ApiError && e.code === "NO_MODULES_COMPLETED") { setStage({ kind: "fatal", message: "Every test was skipped, so there is nothing to report. Start again to run at least one test." }); return; }
      setStage({ kind: "fatal", message: describeError(e) });
    });
    return () => { active = false; };
  }, [stage.kind, assessment, router, stopCamera]);

  const leave = async () => {
    stopCamera();
    if (assessment && !["COMPLETED", "CANCELLED"].includes(assessment.status)) await cancelAssessment(assessment.id).catch(() => undefined);
    window.sessionStorage.removeItem(STORAGE_KEY);
    router.push("/dashboard");
  };

  const progress = useMemo(() => {
    const index = stage.kind === "consent" ? 0 : stage.kind === "device" ? 1 : stage.kind === "calibration" ? 2 : stage.kind === "module-intro" || stage.kind === "testing" ? 3 : stage.kind === "processing" ? 4 : -1;
    return STEPS.map(([id, label], i) => ({ id, label, state: index < 0 ? "todo" : i < index ? "done" : i === index ? "current" : "todo" }));
  }, [stage.kind]);
  const moduleIndex = (module: AssessmentModuleCode) => (assessment?.modules.findIndex((m) => m.module === module) ?? 0) + 1;
  const live = !!assessment && !["COMPLETED", "CANCELLED"].includes(assessment.status) && stage.kind !== "intro";

  return <div className="assess" data-testid="assessment-root">
    <header className="assess-bar">
      <Link href="/" className="assess-brand" onClick={(e) => { if (live) { e.preventDefault(); setExitOpen(true); } }}><i><Eye size={16} /></i>iris.</Link>
      <nav className="assess-progress" aria-label="Assessment progress">{progress.map((step) => <span key={step.id} data-state={step.state}><i />{step.state === "done" ? <Check size={12} aria-label="done" /> : null}<b>{step.label}</b></span>)}</nav>
      <button className="btn btn-ghost btn-sm" onClick={() => (live ? setExitOpen(true) : router.push("/dashboard"))}><CircleX size={16} />Exit</button>
    </header>
    <AccessibleDialog open={exitOpen} onOpenChange={setExitOpen} title="Leave this assessment?" description="Leaving cancels the assessment. Finished tests are not scored into a result.">
      <div className="btn-row" style={{ justifyContent: "flex-end" }}><button className="btn btn-secondary" onClick={() => setExitOpen(false)}>Stay</button><button className="btn btn-danger" onClick={() => { setExitOpen(false); void leave(); }}>Leave and cancel</button></div>
    </AccessibleDialog>
    <section className="assess-body">
      {stage.kind === "loading" && <div className="assess-panel"><div className="skeleton" style={{ height: 80 }} /><div className="skeleton" style={{ height: 280 }} /></div>}
      {stage.kind === "intro" && <IntroStep busy={busy} error={error} onStart={begin} isGuest={auth.status === "ready" && !auth.isUser} />}
      {stage.kind === "consent" && <ConsentStep copy={assessment?.consent_copy ?? ""} busy={busy} error={error} onAccept={accept} onDecline={decline} />}
      {stage.kind === "device" && <DeviceStep onContinue={deviceDone} onCamera={(handle) => { camera.current = handle; }} />}
      {stage.kind === "calibration" && <>
        {stage.message && <div className="assess-panel" style={{ marginBottom: -8 }}><div className="alert alert-warn">{stage.message}</div></div>}
        <CalibrationStep busy={busy} reasons={stage.reasons} serverError={error} cameraSummary={cameraSummary} needsDistance={!!assessment?.modules.some((m) => m.module === "distance_visual_acuity")} onSubmit={calibrate} />
      </>}
      {stage.kind === "module-intro" && assessment && <ModuleIntroStep module={stage.module} eye={stage.eye} index={moduleIndex(stage.module)} total={assessment.modules.length} busy={busy} error={error} viewingDistanceMm={assessment.modules.find((m) => m.module === stage.module)?.viewing_distance_mm} mirror={assessment.modules.find((m) => m.module === stage.module)?.mirror} onBegin={() => beginModule(stage.module)} onSkip={assessment.modules.find((m) => m.module === stage.module)?.status === "READY" ? () => skipModule(stage.module) : undefined} />}
      {stage.kind === "testing" && assessment && (() => {
        const state = assessment.modules.find((m) => m.module === stage.module);
        if (!state) return null;
        if (state.engine === "examination" && state.exam_id) {
          return <AcuityTest key={state.exam_id} examId={state.exam_id} title={state.title} mirror={state.mirror} viewingDistanceMm={state.viewing_distance_mm} fingerprint={fingerprint} checkFingerprint={checkFingerprint} cameraSummary={cameraSummary} onEyeChange={eyeChange(stage.module)} onFinished={moduleFinished} onRecalibrate={recalibrate} />;
        }
        return <ProtocolTest key={`${state.module}-${state.current_eye}`} assessmentId={assessment.id} module={stage.module} fingerprint={fingerprint} checkFingerprint={checkFingerprint} onEyeChange={eyeChange(stage.module)} onFinished={moduleFinished} onRecalibrate={recalibrate} />;
      })()}
      {stage.kind === "processing" && <div className="assess-panel" style={{ justifyItems: "center", textAlign: "center" }}><span className="spinner" style={{ width: 28, height: 28 }} /><h1 className="t-title">Scoring your answers</h1><p className="t-body">The IRIS service is calculating results from the responses it recorded.</p></div>}
      {stage.kind === "fatal" && <div className="assess-panel"><div className="empty"><CircleX size={28} style={{ color: "var(--bad)" }} /><h1 className="t-title">The assessment cannot continue</h1><p className="t-body">{stage.message}</p><div className="btn-row"><button className="btn btn-secondary" onClick={() => void leave()}>Back to dashboard</button><button className="btn btn-primary" onClick={() => { window.sessionStorage.removeItem(STORAGE_KEY); setAssessment(null); setError(""); setStage({ kind: "intro" }); }}>Start over</button></div></div></div>}
    </section>
    <footer className="assess-foot"><span>IRIS · Preliminary screening, not a diagnosis</span><span>Clinical validation not established</span></footer>
  </div>;
}
