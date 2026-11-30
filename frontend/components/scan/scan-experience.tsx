"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { gsap } from "gsap";
import { animate } from "animejs";
import { Crosshair, ScanLine, CircleX, Focus, Clock3 } from "lucide-react";
import { TiltCard } from "../tilt-card";
import { AccessibleDialog } from "../accessible-dialog";
import { ClinicLanguage } from "./clinic-language";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, AudioLines, Camera, Check, ChevronLeft, ChevronRight, CircleHelp, Eye, EyeOff, MoveHorizontal, Ruler, ShieldCheck, Sparkles, Volume2 } from "lucide-react";
import { ApiError, calibrateExamination, cancelExamination, checkExaminationQuality, completeExamination, createExamination, createGuestSession, fetchExamination, fetchExaminationReport, fetchExamGuide, fetchNextExaminationTrial, pauseExaminationForRecalibration, recordExaminationConsent, requestCalibrationAssistance, requestExaminationGuidance, startExamination, submitExaminationResponse, type ExamGuide, type ExamSession, type ExamTrial } from "@iris/api-client";
import { cameraInitializationMessage, deviceConfigurationFingerprint, readBrowserGeometry, startPositionMonitor, type CameraInitializationStage, type PositionMonitorSummary } from "@/lib/examination/device";
import { useAssistantLocale } from "@/components/assistant-language";
import styles from "./scan-experience.module.css";

const ClinicIris = dynamic(() => import("./clinic-iris"), { ssr: false });

type Stage = "loading" | "welcome" | "consent" | "readiness" | "calibration" | "camera" | "preparation" | "testing" | "paused" | "report" | "inconclusive";
const directions = ["up", "right", "down", "left"] as const;
type Direction = (typeof directions)[number];

export function ScanExperience() {
  const router = useRouter();
  const [guideAttempt, setGuideAttempt] = useState(0);
  const [guide, setGuide] = useState<ExamGuide["guide"] | null>(null);
  const [stage, setStage] = useState<Stage>("loading");
  const [module, setModule] = useState<ExamSession["module"]>("near_visual_acuity");
  const [exam, setExam] = useState<ExamSession | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [displayWidth, setDisplayWidth] = useState("");
  const [screenMeasurementConfirmed, setScreenMeasurementConfirmed] = useState(false);
  const [distanceMeasurementConfirmed, setDistanceMeasurementConfirmed] = useState(false);
  const [environment, setEnvironment] = useState<Record<string, boolean>>({});
  const [monitoring, setMonitoring] = useState(false);
  const [cameraInitStage, setCameraInitStage] = useState<CameraInitializationStage | "idle">("idle");
  const [cameraPreviewVideo, setCameraPreviewVideo] = useState<HTMLVideoElement | null>(null);
  const [detectedFaceCount, setDetectedFaceCount] = useState(0);
  const [cameraSummary, setCameraSummary] = useState<PositionMonitorSummary | null>(null);
  const [calibrationFingerprint, setCalibrationFingerprint] = useState<string | null>(null);
  const calibrationSubmittingRef = useRef(false);
  const [relativeDirection, setRelativeDirection] = useState<PositionMonitorSummary["relativeDirection"]>("unknown");
  const [trial, setTrial] = useState<ExamTrial | null>(null);
  const [report, setReport] = useState<Record<string, unknown> | null>(null);
  const [reportId, setReportId] = useState<string | null>(null);
  const [assistant, setAssistant] = useState("");
  const [assistantLocale, setAssistantLocale] = useAssistantLocale();
  const [voiceStatus, setVoiceStatus] = useState("");
  const [mobileUnsupported, setMobileUnsupported] = useState(false);
  const [voiceAvailable, setVoiceAvailable] = useState(false);
  const monitorRef = useRef<Awaited<ReturnType<typeof startPositionMonitor>> | null>(null);
  const monitorInitAbortRef = useRef<AbortController | null>(null);
  const fingerRef = useRef("");
  const workingRef = useRef(false);
  const near = module === "near_visual_acuity";
  const guideStages: Array<{id:string;label:string}> = guide?.stages ?? [];
  const progressStage = stage === "paused" ? "calibration" : stage === "inconclusive" ? "report" : stage;
  const distanceMm = guide?.modules?.[module]?.viewing_distance_mm;
  const distanceLabel = typeof distanceMm === "number"
    ? distanceMm >= 1000 ? `${distanceMm / 1000} m` : `${distanceMm / 10} cm`
    : "";
  const step = guideStages.findIndex(item => item.id === progressStage);
  const [exitOpen, setExitOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const liveExam = exam && !["report","inconclusive"].includes(stage) && !["COMPLETED","CANCELLED","INCONCLUSIVE"].includes(exam.status);
  const requestExit = () => { if (liveExam) setExitOpen(true); else void leaveClinic(); };
  const micro = (event: React.SyntheticEvent<HTMLButtonElement>) => {
    if (stage === "testing" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const icon = event.currentTarget.querySelector("svg");
    if (icon) animate(icon,{x:[0,3,0],duration:260,ease:"outQuad"});
  };
  useEffect(() => {
    if (stage === "loading" || stage === "testing") return;
    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(content.current,{y:8,opacity:.85},{y:0,opacity:1,duration:.32,clearProps:"transform,opacity"});
      if(stage === "welcome") gsap.from(header.current,{y:-5,duration:.32,clearProps:"transform"});
    });
    return () => media.revert();
  },[stage]);

  useEffect(() => {
    const controller = new AbortController();
    let mounted = true;
    const timeout = window.setTimeout(() => controller.abort(), 15_000);
    fetchExamGuide({ signal: controller.signal }).then(({guide: nextGuide}) => {
      if (mounted) { setGuide(nextGuide); setStage("welcome"); }
    }).catch(() => {
      if (mounted) { setError("The examination guide could not be loaded. Check your connection and try again."); setStage("welcome"); }
    }).finally(() => window.clearTimeout(timeout));
    return () => { mounted = false; window.clearTimeout(timeout); controller.abort(); };
  }, [guideAttempt]);

  useEffect(() => {
    setMobileUnsupported(window.screen.width < 700 && navigator.maxTouchPoints > 0);
    const speechWindow = window as Window & { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown };
    setVoiceAvailable(!!(speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition));
  }, []);

  const stopMonitor = useCallback(() => {
    monitorInitAbortRef.current?.abort();
    monitorInitAbortRef.current = null;
    if (monitorRef.current) {
      const summary = monitorRef.current.stop();
      setCameraSummary(summary);
      monitorRef.current = null;
    }
    setMonitoring(false);
    setCameraPreviewVideo(null);
    setCameraInitStage("idle");
  }, []);

  const leaveClinic = async () => {
    stopMonitor();
    if (exam && !["COMPLETED", "CANCELLED", "INCONCLUSIVE"].includes(exam.status)) {
      await cancelExamination(exam.id).catch(() => undefined);
    }
    router.push("/");
  };

  useEffect(() => () => { monitorInitAbortRef.current?.abort(); monitorRef.current?.stop(); }, []);

  useEffect(() => {
    if (stage !== "inconclusive" || !exam) return;
    let active = true;
    fetchExaminationReport(exam.id).then((result) => {
      if (active) { setReport(result.report); setReportId(result.report_id); }
    }).catch(() => undefined);
    return () => { active = false; };
  }, [stage, exam?.id]);

  const ensureGuest = async () => {
    try {
      await createGuestSession();
    } catch (e) {
      if (!(e instanceof ApiError) || ![409, 422].includes(e.status)) throw e;
    }
  };

  const begin = async () => {
    setBusy(true); setError("");
    setCalibrationFingerprint(null);
    try { await ensureGuest(); const result = await createExamination(module); setExam(result.exam); setStage("consent"); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  const acceptConsent = async () => {
    if (!exam) return;
    setBusy(true); setError("");
    try { const result = await recordExaminationConsent(exam.id, true); setExam(result.exam); setStage("readiness"); }
    catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  };

  const runPositionCheck = async () => {
    if (monitorRef.current) return;
    monitorInitAbortRef.current?.abort();
    const initialization = new AbortController();
    monitorInitAbortRef.current = initialization;
    setBusy(true); setError("");
    setCameraInitStage("checking");
    try {
      const running = await startPositionMonitor((_count, _face, faceCount) => {
        setDetectedFaceCount(faceCount);
        const state = runningRef.current?.snapshot();
        if (!state) return;
        setCameraSummary(state); setRelativeDirection(state.relativeDirection);
      }, (nextStage, video) => {
        setCameraInitStage(nextStage);
        if (video) setCameraPreviewVideo(video);
        if (nextStage === "error") {
          setError("The local camera stream or vision check stopped unexpectedly. Re-enable the camera and retry.");
          if (monitorRef.current) {
            monitorRef.current.stop();
            monitorRef.current = null;
            runningRef.current = null;
            setMonitoring(false);
            setCameraPreviewVideo(null);
          }
        }
      }, initialization.signal);
      runningRef.current = running;
      monitorRef.current = running;
      setMonitoring(true); setCameraSummary(running.snapshot());
      setTimeout(() => { const current = monitorRef.current?.snapshot(); if (current) { setCameraSummary(current); setRelativeDirection(current.relativeDirection); } }, 2200);
    } catch (e) {
      if (initialization.signal.aborted) return;
      setCameraInitStage("error");
      setError(cameraInitializationMessage(e));
    }
    finally {
      setBusy(false);
      if (!monitorRef.current && monitorInitAbortRef.current === initialization) monitorInitAbortRef.current = null;
    }
  };
  const runningRef = useRef<Awaited<ReturnType<typeof startPositionMonitor>> | null>(null);

  const startReadyExamination = async (fingerprint: string, examId: string) => {
    setBusy(true);
    setError("");
    try {
      const started = await startExamination(examId, fingerprint);
      setExam(started.exam);
      if (started.exam.status !== "TESTING_RIGHT_EYE") {
        const current = await fetchExamination(examId).catch(() => started.exam);
        setExam(current);
        if (current.status === "TESTING_RIGHT_EYE") {
          setStage("preparation");
          setCalibrationFingerprint(null);
          return;
        }
        if (current.status === "INCONCLUSIVE") {
          stopMonitor();
          setStage("inconclusive");
          setCalibrationFingerprint(null);
          return;
        }
        setError(`The backend reports ${current.status}. The examination will stay at its verified stage until it can continue.`);
        if (current.status === "RECALIBRATION_REQUIRED") {
          stopMonitor();
          setStage("calibration");
        }
        return;
      }
      setCalibrationFingerprint(null);
      setStage("preparation");
    } catch (e) {
      const current = await fetchExamination(examId).catch(() => null);
      if (current) setExam(current);
      if (current?.status === "TESTING_RIGHT_EYE") {
        setCalibrationFingerprint(null);
        setStage("preparation");
        return;
      }
      if (current?.status === "INCONCLUSIVE") {
        stopMonitor();
        setCalibrationFingerprint(null);
        setStage("inconclusive");
        return;
      }
      if (current?.status === "RECALIBRATION_REQUIRED") {
        stopMonitor();
        setError("The backend requires a fresh calibration because the display configuration changed. Recheck the screen and viewing distance.");
        setStage("calibration");
        setCalibrationFingerprint(null);
        return;
      }
      setError(`Calibration passed, but the examination did not start. ${(e as Error).message || "Check the backend connection, then retry starting."}`);
      setCalibrationFingerprint(fingerprint);
      setStage("camera");
    } finally {
      setBusy(false);
    }
  };

  const calibrationCameraReasons = new Set([
    "camera_permission_denied",
    "insufficient_camera_samples",
    "relative_position_not_stable",
    "face_not_consistently_detected",
    "camera_exposure_outside_engineering_band",
    "environment_check_not_passed",
  ]);

  const calibrate = async () => {
    if (!exam || !guide || calibrationSubmittingRef.current) return;
    calibrationSubmittingRef.current = true;
    setBusy(true); setError("");
    try {
      const geometry = readBrowserGeometry();
      const width = Number(displayWidth);
      if (!Number.isFinite(width) || width <= 100 || width > 1200 || !screenMeasurementConfirmed) {
        throw new Error("Measure the active display panel, excluding its bezel, enter a width from 101 to 1200 mm, and confirm it.");
      }
      if (!distanceMeasurementConfirmed) {
        throw new Error("Measure the screen-to-eye distance with a tape measure and confirm the marked position.");
      }
      const summary = monitorRef.current?.snapshot() ?? cameraSummary;
      if (!summary || summary.sampleCount < 10) throw new Error("Keep the camera check running until at least 10 local video frames have been processed.");
      const result = await calibrateExamination(exam.id, {
        display_width_mm: width,
        screen_css_width: geometry.screenCssWidth, screen_css_height: geometry.screenCssHeight,
        viewport_css_width: geometry.viewportCssWidth, viewport_css_height: geometry.viewportCssHeight,
        device_pixel_ratio: geometry.devicePixelRatio, visual_viewport_scale: geometry.visualViewportScale,
        viewing_distance_mm: near ? 400 : 4000, device_orientation: geometry.deviceOrientation,
        environment: { room_lighting_even: !!environment.room_lighting_even, screen_free_of_glare: !!environment.screen_free_of_glare, screen_brightness_at_max: !!environment.screen_brightness_at_max, browser_fullscreen: !!environment.browser_fullscreen },
        camera_access_granted: summary.cameraAccessGranted,
        camera_relative_position_stable: summary.cameraRelativePositionStable,
        camera_sample_count: summary.sampleCount,
        camera_face_present_fraction: summary.cameraFacePresentFraction,
        camera_exposure_in_band: summary.cameraExposureInBand,
      });
      setExam(result.exam);
      const reasonText = result.reasons.map((reason) => guide.calibration_messages?.[reason] ?? reason).join(" ");
      if (result.exam.status === "INCONCLUSIVE" || result.status === "unsupported") {
        stopMonitor();
        setError(reasonText || "The backend cannot support this display configuration.");
        setStage("inconclusive");
        return;
      }
      if (result.exam.status === "RECALIBRATION_REQUIRED" || result.status !== "passed") {
        setError(reasonText || "The backend requires a calibration correction.");
        setCalibrationFingerprint(null);
        stopMonitor();
        if (result.exam.status === "RECALIBRATION_REQUIRED" && result.reasons.some((reason) => calibrationCameraReasons.has(reason))) {
          setStage("camera");
        } else {
          setStage("calibration");
        }
        return;
      }
      if (result.exam.status !== "READY" || !result.device_configuration_fingerprint) {
        const current = await fetchExamination(exam.id).catch(() => result.exam);
        setExam(current);
        setError(`Calibration response did not confirm a ready examination. Backend state: ${current.status}.`);
        return;
      }
      // Use the fingerprint returned with the authoritative passing evaluation.
      fingerRef.current = result.device_configuration_fingerprint;
      setCalibrationFingerprint(result.device_configuration_fingerprint);
      await startReadyExamination(result.device_configuration_fingerprint, exam.id);
    } catch (e) {
      if (e instanceof ApiError && exam) {
        const current = await fetchExamination(exam.id).catch(() => null);
        if (current) {
          setExam(current);
          if (current.status === "TESTING_RIGHT_EYE") { setStage("preparation"); return; }
          if (current.status === "INCONCLUSIVE") { stopMonitor(); setStage("inconclusive"); setError((e as Error).message); return; }
          if (current.status === "RECALIBRATION_REQUIRED") {
            stopMonitor();
            setStage("calibration");
            setError(`Backend state ${current.status}: ${(e as Error).message}`);
            return;
          }
        }
      }
      setError((e as Error).message);
    } finally {
      calibrationSubmittingRef.current = false;
      setBusy(false);
    }
  };

  const enterTrial = async () => {
    if (!exam) return;
    setBusy(true); setError("");
    try { const geometry = readBrowserGeometry(); fingerRef.current = await deviceConfigurationFingerprint(geometry); const next = await fetchNextExaminationTrial(exam.id, fingerRef.current); setTrial(next); setStage("testing"); }
    catch (e) { await handleApiStateError(e); }
    finally { setBusy(false); }
  };

  const recalibrate = async () => { stopMonitor(); setCalibrationFingerprint(null); setTrial(null); setScreenMeasurementConfirmed(false); setDistanceMeasurementConfirmed(false); setStage("calibration"); };

  const handleApiStateError = async (e: unknown) => {
    const message = (e as Error).message;
    if (e instanceof ApiError && e.code === "RECALIBRATION_REQUIRED" && exam) {
      await pauseExaminationForRecalibration(exam.id, "display_configuration_changed").catch(() => undefined);
      stopMonitor(); setError(message); setStage("paused");
    } else if (e instanceof ApiError && [409, 422].includes(e.status)) { setError(message); setStage("inconclusive"); }
    else setError(message);
  };

  const answer = async (direction: Direction) => {
    if (!exam || !trial || workingRef.current) return;
    workingRef.current = true; setBusy(true); setError("");
    try {
      const geometry = readBrowserGeometry();
      if (await deviceConfigurationFingerprint(geometry) !== fingerRef.current) {
        await pauseExaminationForRecalibration(exam.id, "display_configuration_changed"); stopMonitor(); setStage("paused"); setError("Display settings changed, recalibration is required."); return;
      }
      const summary = monitorRef.current?.snapshot();
      if (!summary || !summary.cameraRelativePositionStable || summary.cameraFacePresentFraction < 0.8 || !summary.cameraExposureInBand) {
        await pauseExaminationForRecalibration(exam.id, "camera_position_changed"); stopMonitor(); setStage("paused"); setError("Local camera conditions changed. Return to your measured position and recalibrate."); return;
      }
      const result = await submitExaminationResponse(exam.id, trial.trial_id, direction, fingerRef.current);
      setExam(result.exam); setTrial(null);
      if (["TESTING_RIGHT_EYE", "TESTING_LEFT_EYE"].includes(result.exam.status)) {
        if (result.exam.current_eye !== trial.eye) setStage("preparation"); else await enterTrial();
      } else if (result.exam.status === "VALIDATING") {
        const quality = await checkExaminationQuality(exam.id, fingerRef.current, {
          camera_access_granted: summary.cameraAccessGranted,
          camera_relative_position_stable: summary.cameraRelativePositionStable,
          camera_face_present_fraction: summary.cameraFacePresentFraction,
          camera_exposure_in_band: summary.cameraExposureInBand,
        });
        if (quality.status === "pass") {
          await completeExamination(exam.id); const data = await fetchExaminationReport(exam.id); setReport(data.report); setReportId(data.report_id); setStage("report");
        } else if (quality.session_status === "RECALIBRATION_REQUIRED") {
          setError("The backend requires a new calibration. No result is shown for this attempt.");
          setStage("paused");
        } else { setError("The backend could not confirm sufficient evidence. No numeric result is shown."); setStage("inconclusive"); }
        stopMonitor();
      }
    } catch (e) { await handleApiStateError(e); }
    finally { workingRef.current = false; setBusy(false); }
  };

  useEffect(() => {
    if (stage !== "testing" || !near || exitOpen) return;
    const onKey = (event: KeyboardEvent) => { const byKey: Record<string, Direction> = { ArrowUp: "up", ArrowRight: "right", ArrowDown: "down", ArrowLeft: "left" }; if (!event.defaultPrevented && byKey[event.key]) { event.preventDefault(); void answer(byKey[event.key]!); } };
    window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey);
  });

  const speak = () => { const text = exam?.current_eye ? guide?.eye_preparation?.[exam.current_eye]?.instruction : guide?.testing?.prompt; if (text && "speechSynthesis" in window) { window.speechSynthesis.cancel(); window.speechSynthesis.speak(new SpeechSynthesisUtterance(text)); } };
  const listenForDirection = () => {
    type Recognition = { lang: string; onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; start: () => void };
    type RecognitionConstructor = new () => Recognition;
    const speechWindow = window as Window & { SpeechRecognition?: RecognitionConstructor; webkitSpeechRecognition?: RecognitionConstructor };
    const SpeechRecognition = speechWindow.SpeechRecognition ?? speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognition) { setVoiceStatus("Voice recognition is unavailable in this browser. Use the labelled controls if you are at near distance."); return; }
    const recognition = new SpeechRecognition(); recognition.lang = "en-US"; setVoiceStatus("Listening for up, right, down or left…");
    recognition.onresult = (event) => { const text = event.results[0]?.[0]?.transcript.toLowerCase() ?? ""; const direction = directions.find((item) => new RegExp(`\\b${item}\\b`).test(text)); if (direction) { setVoiceStatus(`Heard ${direction}.`); void answer(direction); } else setVoiceStatus("Direction not recognized. Try once more or use the controls."); };
    recognition.onerror = () => setVoiceStatus("Voice input did not complete. You can retry or use the controls."); recognition.onend = () => setVoiceStatus((current) => current.startsWith("Listening") ? "" : current); recognition.start();
  };
  const explain = async (task: "exam_assistance" | "calibration_explanation" | "report_explanation" = "exam_assistance") => {
    if (!exam) return; setAssistant("");
    try { const result = task === "calibration_explanation"
      ? await requestCalibrationAssistance(exam.id, assistantLocale, ["plain_language", "short_steps"])
      : await requestExaminationGuidance(exam.id, assistantLocale, ["plain_language", "short_steps"]); setAssistant(result.message); }
    catch { setAssistant(guide?.assistant?.unavailable ?? "Reviewed instructions are available on this screen."); }
  };

  const directionsIcon: Record<Direction, typeof ArrowUp> = { up: ArrowUp, right: ArrowRight, down: ArrowDown, left: ArrowLeft };
  const selectedEye = exam?.current_eye ?? "right";
  const activeTrial = stage === "testing";

  return <main className={`${styles.root} ${activeTrial ? styles.measurement : ""}`} data-testid="scan-root">
    <header ref={header} className={styles.topbar}>
      <a href="/" className={styles.brand} onClick={e=>{if(liveExam){e.preventDefault();requestExit();}}}><span className={styles.brandMark}>I</span><span>IRIS <small>VISION LAB</small></span></a>
      <div className={styles.topRight}>
        <ClinicLanguage locale={assistantLocale} onChange={setAssistantLocale}/>
        <span className={styles.pilot}><span/>Experimental pilot</span>
        <button className={styles.exit} disabled={busy} onPointerEnter={micro} onFocus={micro} onClick={requestExit}><CircleX size={16}/>Exit clinic</button>
      </div>
    </header>
    <AccessibleDialog open={exitOpen} onOpenChange={setExitOpen} title="Leave this examination?" description="Leaving ends the current examination. You can stay to continue from this step.">
      <div className={styles.dialogActions}>
        <button className={styles.secondary} onClick={()=>setExitOpen(false)}>Stay in clinic</button>
        <button className={styles.exit} onClick={()=>{setExitOpen(false);void leaveClinic();}}>Exit clinic</button>
      </div>
    </AccessibleDialog>
    {step >= 0 && <nav className={styles.rail} aria-label="Examination progress">
      <div className={styles.stepCount}>Step <strong>{step+1}</strong> of {guideStages.length}<b>{guideStages[step].label}</b></div>
      <ol>{guideStages.map((item,i)=><li key={item.id} aria-current={step===i?"step":undefined} data-done={i<step}><i>{i<step?<Check size={13} aria-label="Completed"/>:i+1}</i><span>{item.label}</span></li>)}</ol>
      <progress aria-label="Current examination step" value={step+1} max={guideStages.length}/>
    </nav>}
    <section className={`${styles.clinic} ${stage === "welcome"?styles.entrance:styles.single}`}>
      {stage === "welcome" && <figure className={styles.instrument} data-starting={busy} aria-hidden="true">
        <div className={styles.opticalWindow}>
          <svg className={styles.dial} viewBox="0 0 400 400" fill="none" stroke="currentColor">
            <circle cx="200" cy="200" r="177" opacity=".28"/>
            {Array.from({length:96},(_,i)=><path key={i} transform={`rotate(${i*3.75} 200 200)`} d={i%8===0?"M200 18v12":"M200 23v4"} opacity={i%8===0?.8:.4}/>)}
          </svg>
          <div className={styles.staticIris}/><ClinicIris near={near}/>
        </div>
        {guide?.modules?.[module] && <figcaption><span><Focus size={16}/>{guide.modules[module].label}</span><b>{distanceLabel}</b></figcaption>}
      </figure>}
      <div ref={content} className={styles.content}>
        {stage === "loading" && <Panel title="Preparing your clinic" text="Connecting to the IRIS screening service…"/>}
        {stage === "welcome" && <>
          <h1>{(guide?.title ?? "A calm first look at your vision").split(/(vision\.?$)/i).map((part:string,i:number)=>i===1?<em key={i}>{part.replace(/\.$/,"")}.</em>:part)}</h1>
          <p className={styles.lead}>{guide?.summary}</p>
          <div className={styles.moduleGrid} role="group" aria-label="Examination type">
            {Object.entries(guide?.modules ?? {}).map(([key,value]:[string,any])=>{
              const unavailable = key === "distance_visual_acuity" && !voiceAvailable;
              const selected = module === key;
              return <TiltCard key={key} label={value.label} className={styles.choiceTilt}>
                <button disabled={unavailable} aria-pressed={selected} onClick={()=>setModule(key as ExamSession["module"])}
                  className={`${styles.moduleCard} ${selected?styles.selected:""}`}>
                  <span className={styles.moduleIcon}>{key==="near_visual_acuity"?<ScanLine size={22}/>:<Crosshair size={22}/>}</span>
                  <b>{value.label}</b><small>{value.description}</small>
                  {key==="distance_visual_acuity" && <small>{value.response_note}{unavailable && " Unavailable in this browser."}</small>}
                  <span className={styles.radio} aria-hidden="true"><i/></span>
                </button>
              </TiltCard>;
            })}
          </div>
          <ul className={styles.limitList}>{guide?.limitations?.map((text: string) => <li key={text}><ShieldCheck size={16}/>{text}</li>)}</ul>
          <div className={styles.actionRow}><button className={styles.primary} disabled={busy || !guide} onPointerEnter={micro} onFocus={micro} onClick={begin}>{busy ? "Preparing…" : "Start examination"}<ChevronRight size={18}/></button><span className={styles.actionNote}><Clock3 size={14}/>{guide?.session_time_note}</span></div>
        </>}
        {stage === "consent" && <><Kicker>01 / YOUR CHOICE</Kicker><h1>Before we begin</h1><p className={styles.lead}>Please review what this pilot does and what it cannot tell you.</p><div className={styles.panel}><div className={styles.panelIcon}><ShieldCheck/></div><div><h3>Screening consent</h3><p>{exam?.consent_copy}</p><p>Camera processing happens locally. No continuous recordings or facial meshes are stored. Your answers and derived screening data are tied to this guest session.</p></div></div><div className={styles.actionRow}><button className={styles.secondary} onClick={() => { setExam(null); setStage("welcome"); }}>Not now</button><button className={styles.primary} disabled={busy} onClick={acceptConsent}>I understand and agree<ChevronRight size={18}/></button></div></>}
        {stage === "readiness" && <><Kicker>02 / DEVICE READINESS</Kicker><h1>Let’s prepare your space</h1><p className={styles.lead}>Use one laptop, its built-in camera, a physical ruler and tape measure. Nothing pairs to another device.</p><div className={styles.checkList}>{(guide?.requirements ?? []).map((text: string, index: number) => <div key={text}><span>{String(index + 1).padStart(2,"0")}</span><p>{text}</p></div>)}</div>{mobileUnsupported && <ErrorBox text="This pilot currently supports laptop displays only. The mobile layout can be viewed, but the examination cannot start on this device."/>}<div className={styles.notice}><Camera size={18}/><p>Camera permission is requested only when you choose the local position check. If permission is denied, review your browser settings and retry.</p></div><div className={styles.actionRow}><button className={styles.secondary} onClick={() => setStage("consent")}><ChevronLeft size={18}/>Back</button><button className={styles.primary} disabled={mobileUnsupported} onClick={() => setStage("calibration")}>Continue to calibration<ChevronRight size={18}/></button></div></>}
        {stage === "calibration" && <>
          <Kicker>03 / SCREEN & DISTANCE CALIBRATION</Kicker>
          <h1>Measure your screen, then your seat</h1>
          <p className={styles.lead}>{guide?.calibration?.reference_instructions}</p>
          <div className={styles.calibrationPanel}>
            <div className={styles.rulerHeader}><Ruler size={19}/><span>{guide?.calibration?.reference_title ?? "Measure the visible screen panel"}</span></div>
            <label className={styles.field}>Visible screen panel width (mm)
              <input aria-label="Visible screen panel width in millimetres" type="number" min="101" max="1200" step="1" value={displayWidth} onChange={(e) => setDisplayWidth(e.target.value)}/>
            </label>
            <p className={`${styles.finePrint} ${styles.displayWidthTip}`}>{guide?.calibration?.display_width_instructions}</p>
            <label className={styles.attestation}><input type="checkbox" checked={screenMeasurementConfirmed} onChange={(e) => setScreenMeasurementConfirmed(e.target.checked)}/>I measured the active panel width with a physical ruler, excluding the bezel.</label>
          </div>
          <div className={styles.panel}><div className={styles.panelIcon}><MoveHorizontal/></div><div><h3>Measure your viewing position</h3><p>{guide?.calibration?.distance_instructions}</p><b>{near ? "Near task: 400 mm" : "Distance task: 4,000 mm"}</b></div></div>
          <label className={styles.attestation}><input type="checkbox" checked={distanceMeasurementConfirmed} onChange={(e) => setDistanceMeasurementConfirmed(e.target.checked)}/>I used a tape measure and positioned my eyes at the marked {near ? "400 mm" : "4,000 mm"} distance.</label>
          <p className={styles.finePrint}>The camera tracks relative movement only. It cannot measure physical distance. Keep the same tape-measured seat mark.</p>
          {exam?.status === "RECALIBRATION_REQUIRED" && <p className={styles.finePrint}>Your measured seat distance remains confirmed. Update the screen-width measurement only if the message above identifies it, then continue to run a fresh position check.</p>}
          <div className={styles.actionRow}><button className={styles.secondary} onClick={() => setStage("readiness")}><ChevronLeft size={18}/>Back</button><button className={styles.primary} onClick={() => setStage("camera")}>Continue<ChevronRight size={18}/></button></div>
        </>}
        {stage === "camera" && <><Kicker>04 / LOCAL POSITION CHECK</Kicker><h1>{guide?.camera?.title}</h1><p className={styles.lead}>{guide?.camera?.privacy}</p><div className={styles.cameraCard}><div className={styles.cameraPreview}>{cameraPreviewVideo ? <video ref={(node) => { if(node && cameraPreviewVideo.srcObject && node.srcObject !== cameraPreviewVideo.srcObject) { node.srcObject=cameraPreviewVideo.srcObject; void node.play().catch(() => undefined); } }} muted playsInline autoPlay/> : <div className={styles.cameraPlaceholder}><Camera size={31}/><span>Camera remains in this browser</span></div>}<div className={`${styles.faceTarget} ${cameraSummary?.cameraRelativePositionStable ? styles.faceGood : ""}`}><span/></div></div><div className={styles.cameraStatus}><b>{cameraInitStage === "permission" ? "Waiting for camera permission" : cameraInitStage === "runtime" ? "Loading local vision runtime" : cameraInitStage === "model" ? "Loading local face-position model" : cameraInitStage === "preview" ? "Starting camera preview" : cameraInitStage === "detecting" ? detectedFaceCount > 1 ? "More than one face detected, please be alone in frame" : detectedFaceCount === 1 ? (relativeDirection === "closer" ? guide?.camera?.farther : relativeDirection === "farther" ? guide?.camera?.closer : guide?.camera?.hold) : guide?.camera?.not_detected : cameraInitStage === "error" ? "Camera check needs attention" : "Camera check not started"}</b><small>{cameraSummary?.sampleCount ?? 0} local samples · frames never leave your device</small><small aria-live="polite">{cameraInitStage === "runtime" || cameraInitStage === "model" ? "Loading files from this device" : cameraInitStage === "detecting" ? "Waiting for a single face in view" : ""}</small></div></div>{exam?.status === "RECALIBRATION_REQUIRED" && <p className={styles.finePrint}>Your screen-width entry and measured seat distance are retained. Correct the specific camera or room condition above, then run a fresh position check.</p>}{error && <ErrorBox text={error}/>}<div className={styles.actionRow}><button className={styles.secondary} onClick={() => { stopMonitor(); setStage("calibration"); }}><ChevronLeft size={18}/>Back</button>{!monitoring ? <button className={styles.primary} disabled={busy} onClick={runPositionCheck}><Camera size={17}/>{busy ? cameraInitStage === "permission" ? "Waiting for permission…" : "Preparing local camera check…" : cameraInitStage === "error" ? "Retry camera check" : "Allow camera and check position"}</button> : <button className={styles.primary} disabled={busy || (!calibrationFingerprint && (cameraSummary?.sampleCount ?? 0) < 10)} onClick={() => calibrationFingerprint && exam?.status === "READY" ? void startReadyExamination(calibrationFingerprint, exam.id) : void calibrate()}>{calibrationFingerprint && exam?.status === "READY" ? "Start examination" : "Calibrate and begin"}<ChevronRight size={18}/></button>}</div>{error && <button className={styles.textButton} onClick={() => void explain("calibration_explanation")}><Sparkles size={16}/>Explain this calibration message</button>}<div className={styles.checkGrid}>{guide?.environment_checks?.map((item: any) => <label key={item.id}><input type="checkbox" checked={!!environment[item.id]} onChange={(e) => setEnvironment({...environment,[item.id]:e.target.checked})}/>{item.label}</label>)}</div></>}
        {stage === "preparation" && <><Kicker>05 / INDIVIDUAL EYE PREPARATION</Kicker><div className={styles.eyeBadge}><Eye size={20}/>{guide?.eye_preparation?.[selectedEye]?.label}</div><h1>One eye at a time</h1><p className={styles.lead}>{guide?.eye_preparation?.[selectedEye]?.instruction}</p><div className={styles.coverVisual}><div className={selectedEye === "right" ? styles.eyeOpen : styles.eyeCovered}><Eye size={35}/><span>LEFT</span></div><div className={selectedEye === "left" ? styles.eyeOpen : styles.eyeCovered}><Eye size={35}/><span>RIGHT</span></div></div><div className={styles.notice}><EyeOff size={18}/><p>Use a clean card or your palm as a cover, without pressure. Keep the other eye open. Do not use another device.</p></div><div className={styles.actionRow}><button className={styles.secondary} onClick={speak}><Volume2 size={17}/>Speak instructions</button><button className={styles.primary} disabled={busy} onClick={enterTrial}>I’m ready<ChevronRight size={18}/></button></div></>}
        {stage === "testing" && trial && <div className={styles.testWrap}><Kicker>SCREENING · {trial.eye.toUpperCase()} EYE · TRIAL {trial.step}</Kicker><h1 className={styles.testPrompt}>{guide?.testing?.prompt}</h1><p className={styles.testHint}>{near ? "Arrow keys or labelled controls" : "Listen to the prompt, then answer by voice"}</p><div className={styles.stimulusSurface} aria-label={`Tumbling E, open side facing ${trial.orientation}`}><svg width={trial.css_height_px} height={trial.css_height_px} viewBox="0 0 100 100" role="img" aria-hidden="true"><g transform={`rotate(${({up:0,right:90,down:180,left:270} as Record<string,number>)[trial.orientation]} 50 50)`} fill="none" stroke="#101626" strokeWidth={trial.stroke_width_css_px * 100 / trial.css_height_px} strokeLinecap="square"><path d="M10 10 H90 M10 10 V90 M10 50 H90 M10 90 H90"/></g></svg></div>{near && <div className={styles.choiceGrid}>{directions.map((direction) => { const Icon = directionsIcon[direction]; return <button key={direction} disabled={busy} className={styles.choice} onClick={() => void answer(direction)} aria-label={`Open side points ${direction}`}><Icon size={26}/><span>{direction}</span></button>; })}</div>}{!near && <div className={styles.voiceBox}><p>{guide?.testing?.voice_help}</p><button className={styles.secondary} onClick={listenForDirection}><AudioLines size={17}/>Speak direction</button>{voiceStatus && <small role="status">{voiceStatus}</small>}</div>}<div className={styles.testFoot}><button className={styles.textButton} onClick={speak}><Volume2 size={16}/>Speak prompt</button><button className={styles.textButton} onClick={() => void explain()}><CircleHelp size={16}/>IRIS Guide</button>{relativeDirection !== "steady" && <span className={styles.warningInline}><AlertTriangle size={15}/> Position check needed</span>}</div><p className={styles.flatNote}>Stimulus size and orientation are set by the examination protocol. The camera does not measure viewing distance.</p></div>}
        {stage === "paused" && <><Kicker>SCREENING PAUSED</Kicker><h1>Let’s recalibrate</h1><p className={styles.lead}>A device or position change made the current measurement unreliable. We’ll restart the eye sequence after a new calibration.</p>{error && <ErrorBox text={error}/>}<div className={styles.actionRow}><button className={styles.primary} onClick={recalibrate}>Return to calibration<ChevronRight size={18}/></button></div></>}
        {stage === "inconclusive" && <><Kicker>SCREENING STOPPED</Kicker><h1>No result can be shown</h1><p className={styles.lead}>The backend could not confirm that the screening conditions were adequate. This does not indicate a vision condition.</p>{error && <ErrorBox text={error}/>}<Report data={report} guide={guide}/>{reportId && <a className={styles.secondary} href={`/api/backend/api/v1/reports/${reportId}/download`}>Download no-result report</a>}<div className={styles.actionRow}><button className={styles.secondary} onClick={() => setStage("welcome")}>Start a new session</button><a className={styles.primary} href="/">Return home<ChevronRight size={18}/></a></div></>}
        {stage === "report" && <><Kicker>08 / SCREENING REPORT</Kicker><h1>Your screening summary</h1><p className={styles.lead}>This is an experimental screening summary, not a diagnosis or prescription.</p><Report data={report} guide={guide}/>{reportId && <a className={styles.secondary} href={`/api/backend/api/v1/reports/${reportId}/download`}>Download screening report</a>}<div className={styles.panel}><div className={styles.panelIcon}><ShieldCheck/></div><div><h3>Measurement quality and accuracy are different</h3><p>Quality describes whether this session met the software’s measurement checks. Clinical accuracy has not been validated.</p><p>{guide?.report_guidance}</p></div></div><div className={styles.actionRow}><button className={styles.secondary} onClick={() => void explain("report_explanation")}><Sparkles size={17}/>Explain report</button><a className={styles.primary} href="/">Finish<ChevronRight size={18}/></a></div></>}
        {error && !["camera","paused","inconclusive"].includes(stage) && <ErrorBox text={error}/>}
        {stage === "welcome" && error && !guide && <button className={styles.secondary} onClick={() => {setError(""); setStage("loading"); setGuideAttempt(n => n + 1);}}>Retry loading guide</button>}
        {assistant && <div className={styles.assistant} role="status"><Sparkles size={17}/><p>{assistant}</p><button onClick={() => setAssistant("")} aria-label="Dismiss assistant"><Check size={16}/></button></div>}
      </div>
    </section>
    <footer className={styles.footer}><span>IRIS · VISION CARE WITHOUT BARRIERS</span><span>Experimental screening · Clinical validation not established</span></footer>
  </main>;
}

function Kicker({children}:{children:React.ReactNode}) { return <p className={styles.kicker}>{children}</p>; }
function Panel({title,text}:{title:string;text:string}) { return <div className={styles.panel}><div className={styles.panelIcon}><Eye/></div><div><h3>{title}</h3><p>{text}</p></div></div>; }
function ErrorBox({text}:{text:string}) { return <div role="alert" className={styles.error}><AlertTriangle size={17}/><span>{text}</span></div>; }
function Report({data,guide}:{data:Record<string,unknown>|null;guide:ExamGuide["guide"]|null}) {
  if (!data) return <div className={styles.notice}><AlertTriangle/><p>The backend report is not available. No result is displayed.</p></div>;
  const outcomes = Array.isArray(data.outcomes) ? data.outcomes as Array<Record<string, unknown>> : [];
  return <div className={styles.reportGrid}><div className={styles.reportMeta}><span>MEASUREMENT QUALITY</span><b>{String(data.measurement_quality ?? "not assessed")}</b><span>CLINICAL ACCURACY</span><b>Not validated</b></div>{["right","left"].map((eye) => { const outcome = outcomes.find((item) => item.eye === eye); const hasValue = typeof outcome?.value === "number" && typeof outcome?.unit === "string"; return <div className={styles.eyeResult} key={eye}><span>{eye.toUpperCase()} EYE</span><b>{hasValue ? `${Number(outcome.value).toFixed(2)} ${String(outcome.unit)}` : "No numeric result"}</b><small>{outcome?.kind === "experimental_visual_acuity_threshold" ? "Experimental visual-acuity threshold, not clinically validated." : outcome?.kind === "below_available_display_range" ? "Below this display’s available renderable range." : "Backend report contains no reportable result for this eye."}</small></div>; })}<p className={styles.finePrint}>{String(data.limitation ?? guide?.limitations?.[0] ?? "Experimental screening only.")}</p></div>;
}
