"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertTriangle, Camera, RotateCcw, Check, CameraOff } from "lucide-react";
import type { AssessmentStructuredAnswer } from "@iris/api-client";
import { cameraInitializationMessage } from "@/lib/examination/device";
import { frameBrightness, loadPhotoLandmarker, locateEyes, measureCornealReflex, measurePupilColour } from "@/lib/examination/photo";

type Purpose = "corneal_reflex" | "pupil_reflex";
type Measured = Extract<AssessmentStructuredAnswer, { status: "measured" }>;

type Props = {
  purpose: Purpose;
  screenFlash: boolean;
  instructions: string[];
  busy: boolean;
  onSubmit: (answer: AssessmentStructuredAnswer) => void;
};

type Phase =
  | { kind: "starting" }
  | { kind: "ready" }
  | { kind: "flash" }
  | { kind: "measuring" }
  | { kind: "measured"; answer: Measured; summary: string[]; faceCount: number }
  | { kind: "error"; message: string; reason: string };

/**
 * One webcam photograph, analysed on the device. The preview is mirrored for the
 * person's comfort; measurements are taken on the unmirrored frame.
 */
export function CameraCaptureStep({ purpose, screenFlash, instructions, busy, onSubmit }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: "starting" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
        if (cancelled) { for (const track of stream.getTracks()) track.stop(); return; }
        streamRef.current = stream;
        const video = videoRef.current;
        if (video) { video.srcObject = stream; await video.play().catch(() => undefined); }
        await loadPhotoLandmarker();
        if (!cancelled) setPhase({ kind: "ready" });
      } catch (error) {
        if (!cancelled) setPhase({ kind: "error", message: cameraInitializationMessage(error), reason: error instanceof DOMException && error.name === "NotAllowedError" ? "camera_declined" : "camera_unavailable" });
      }
    })();
    return () => {
      cancelled = true;
      for (const track of streamRef.current?.getTracks() ?? []) track.stop();
      streamRef.current = null;
    };
  }, []);

  const capture = useCallback(async () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) { setPhase({ kind: "error", message: "The camera has not produced a frame yet.", reason: "camera_unavailable" }); return; }
    try {
      if (screenFlash) {
        setPhase({ kind: "flash" });
        await new Promise((resolve) => window.setTimeout(resolve, 1100));
      }
      setPhase({ kind: "measuring" });
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) throw new Error("Image processing is unavailable in this browser.");
      context.drawImage(video, 0, 0);
      const landmarker = await loadPhotoLandmarker();
      const eyes = locateEyes(landmarker, canvas);
      if (!eyes) throw new Error("Eye landmarks were not available in this frame.");
      const ambient = frameBrightness(context, canvas.width, canvas.height);
      let answer: Measured;
      let summary: string[];
      if (eyes.faceCount !== 1) {
        answer = purpose === "corneal_reflex"
          ? { status: "measured", right: { reflex_found: false, iris_radius_px: 1, reflex_dx: 0, reflex_dy: 0 }, left: { reflex_found: false, iris_radius_px: 1, reflex_dx: 0, reflex_dy: 0 }, image_quality: { face_count: eyes.faceCount } }
          : { status: "measured", right: { pupil_found: false, pupil_radius_px: 0, mean_rgb: [0, 0, 0] }, left: { pupil_found: false, pupil_radius_px: 0, mean_rgb: [0, 0, 0] }, ambient_brightness: Math.round(ambient) };
        summary = [eyes.faceCount === 0 ? "No face was found in the frame." : "More than one face was found. Only you should be in the frame."];
      } else if (purpose === "corneal_reflex") {
        const right = measureCornealReflex(context, eyes.right);
        const left = measureCornealReflex(context, eyes.left);
        answer = { status: "measured", right, left, image_quality: { face_count: 1 } };
        summary = [
          `Right eye: iris ${right.iris_radius_px.toFixed(0)} px, reflection ${right.reflex_found ? "found" : "not found"}.`,
          `Left eye: iris ${left.iris_radius_px.toFixed(0)} px, reflection ${left.reflex_found ? "found" : "not found"}.`,
          right.iris_radius_px < 12 || left.iris_radius_px < 12 ? "The eyes are small in the frame; moving closer to the camera improves the measurement." : "Eye size in the frame is adequate.",
        ];
      } else {
        const right = measurePupilColour(context, eyes.right);
        const left = measurePupilColour(context, eyes.left);
        answer = { status: "measured", right, left, ambient_brightness: Math.round(ambient) };
        summary = [
          `Right pupil ${right.pupil_found ? "located" : "not located"}; left pupil ${left.pupil_found ? "located" : "not located"}.`,
          `Frame brightness ${Math.round(ambient)} / 255 ${ambient > 90 ? "(too bright: darken the room and retake)" : "(dark enough)"}.`,
        ];
      }
      canvas.width = 0; canvas.height = 0; // release the frame
      setPhase({ kind: "measured", answer, summary, faceCount: eyes.faceCount });
    } catch (error) {
      setPhase({ kind: "error", message: error instanceof Error ? error.message : "The photo could not be analysed.", reason: "analysis_failed" });
    }
  }, [purpose, screenFlash]);

  const unavailable = (reason: string) => onSubmit({ status: "unavailable", reason });

  return <div className="camera-step">
    {phase.kind === "flash" && <div className="screen-flash" aria-hidden="true" />}
    <div className="stimulus camera-stage" data-testid="stimulus" style={{ padding: 0, overflow: "hidden", position: "relative" }}>
      <video ref={videoRef} muted playsInline autoPlay className="camera-video" aria-label="Camera preview" />
      <div className="camera-guide" aria-hidden="true"><span /><span /></div>
      {phase.kind === "starting" && <div className="camera-overlay"><span className="spinner" /> Starting the camera and the local eye finder…</div>}
      {phase.kind === "measuring" && <div className="camera-overlay"><span className="spinner" /> Measuring…</div>}
    </div>
    {phase.kind === "error" && <div className="alert alert-bad" role="alert"><AlertTriangle size={16} /><div>{phase.message}</div></div>}
    {phase.kind === "measured" && <div className={`alert ${phase.faceCount === 1 ? "" : "alert-warn"}`} role="status"><Check size={16} /><div>{phase.summary.map((line) => <div key={line}>{line}</div>)}<div className="t-small" style={{ marginTop: 6 }}>Only these numbers are sent. The photo is discarded.</div></div></div>}
    <ol className="t-small" style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4 }}>{instructions.map((line) => <li key={line}>{line}</li>)}</ol>
    <div className="assess-actions">
      <button className="btn btn-ghost" disabled={busy} onClick={() => unavailable(phase.kind === "error" ? phase.reason : "skipped_by_user")}><CameraOff size={16} />{phase.kind === "error" ? "Continue without this check" : "Skip this check"}</button>
      <div className="btn-row">
        {phase.kind === "measured" && <button className="btn btn-secondary" disabled={busy} onClick={() => setPhase({ kind: "ready" })}><RotateCcw size={16} />Retake</button>}
        {phase.kind === "measured"
          ? <button className="btn btn-primary btn-lg" disabled={busy} onClick={() => onSubmit(phase.answer)}>{busy ? <span className="spinner" /> : <><Check size={16} />Use this photo</>}</button>
          : <button className="btn btn-primary btn-lg" disabled={busy || phase.kind !== "ready"} onClick={() => void capture()}><Camera size={16} />{screenFlash ? "Flash and capture" : "Capture"}</button>}
      </div>
    </div>
  </div>;
}
