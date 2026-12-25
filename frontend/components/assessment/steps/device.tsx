"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Camera, CameraOff, Check, Sun } from "lucide-react";
import { cameraInitializationMessage, startPositionMonitor, type CameraInitializationStage, type PositionMonitorSummary } from "@/lib/examination/device";

export type CameraHandle = Awaited<ReturnType<typeof startPositionMonitor>>;

export function DeviceStep({ onContinue, onCamera }: { onContinue: (camera: CameraHandle | null) => void; onCamera: (handle: CameraHandle | null) => void }) {
  const [stage, setStage] = useState<CameraInitializationStage | "idle" | "declined">("idle");
  const [summary, setSummary] = useState<PositionMonitorSummary | null>(null);
  const [faces, setFaces] = useState(0);
  const [error, setError] = useState("");
  const [video, setVideo] = useState<HTMLVideoElement | null>(null);
  const [cameraOn, setCameraOn] = useState(false);
  const handle = useRef<CameraHandle | null>(null);
  const abort = useRef<AbortController | null>(null);
  const unsupported = typeof window !== "undefined" && window.screen.width < 700 && navigator.maxTouchPoints > 0;

  useEffect(() => () => { abort.current?.abort(); }, []);

  async function enableCamera() {
    if (handle.current) return;
    abort.current = new AbortController();
    setError("");
    try {
      const running = await startPositionMonitor((_count, _face, faceCount) => {
        setFaces(faceCount);
        setSummary(handle.current?.snapshot() ?? null);
      }, (next, element) => { setStage(next); if (element) setVideo(element); }, abort.current.signal);
      handle.current = running;
      setCameraOn(true);
      onCamera(running);
      setSummary(running.snapshot());
    } catch (e) {
      if (abort.current?.signal.aborted) return;
      setStage("error");
      setError(cameraInitializationMessage(e));
    }
  }
  const ready = !!summary && summary.sampleCount >= 10;
  const statusText = stage === "permission" ? "Waiting for camera permission…" : stage === "runtime" || stage === "model" ? "Loading the local face-position model…" : stage === "detecting" ? faces > 1 ? "More than one face is in view." : faces === 1 ? summary?.relativeDirection === "closer" ? "Move back a little." : summary?.relativeDirection === "farther" ? "Move a little closer." : "Hold this position." : "Looking for a face…" : stage === "error" ? "The camera check could not start." : stage === "declined" ? "Continuing without the camera." : "Camera not started.";

  return <div className="assess-panel fade-in">
    <div><p className="t-label">Step 2 · Device check</p><h1 className="t-display">Set up your screen and seat</h1><p className="t-body" style={{ marginTop: 10 }}>Three things make the results meaningful: a bright even screen, a measured seat, and staying put. The camera is optional and only watches for movement.</p></div>
    {unsupported && <div className="alert alert-warn"><AlertTriangle size={16} />This looks like a phone. The assessment needs a laptop or desktop in landscape; you can read on, but letters will not render at the right size here.</div>}
    <div className="grid grid-2">
      <section className="card" style={{ display: "grid", gap: 10 }}>
        <Sun size={20} style={{ color: "var(--accent)" }} />
        <h2 className="t-subtitle">Screen and room</h2>
        <ul className="list-plain">
          <li><Check size={14} />Turn screen brightness to maximum; switch off night mode and colour filters.</li>
          <li><Check size={14} />Sit facing the screen squarely in an evenly lit room without glare.</li>
          <li><Check size={14} />Make the browser full screen (F11 or ⌃⌘F) and keep zoom at 100%.</li>
          <li><Check size={14} />Have a ruler and a tape measure within reach for the next step.</li>
        </ul>
      </section>
      <section className="card" style={{ display: "grid", gap: 10 }}>
        {stage === "declined" ? <CameraOff size={20} style={{ color: "var(--muted-foreground)" }} /> : <Camera size={20} style={{ color: "var(--accent)" }} />}
        <h2 className="t-subtitle">Position check (optional)</h2>
        <p className="t-small">With your permission the camera tracks relative movement so IRIS can warn when you drift from your measured seat. Frames stay on this device. Without it, the report marks position as not monitored.</p>
        <div style={{ position: "relative", aspectRatio: "4 / 3", borderRadius: 12, overflow: "hidden", background: "var(--surface-muted)", display: "grid", placeItems: "center" }}>
          {video ? <video ref={(node) => { if (node && video.srcObject && node.srcObject !== video.srcObject) { node.srcObject = video.srcObject; void node.play().catch(() => undefined); } }} muted playsInline autoPlay style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)" }} /> : <Camera size={28} style={{ opacity: .4 }} />}
        </div>
        <p className="t-small" aria-live="polite"><b>{statusText}</b>{summary ? ` · ${summary.sampleCount} local samples` : ""}</p>
        {error && <div className="alert alert-bad" role="alert"><AlertTriangle size={16} />{error}</div>}
        {!cameraOn && stage !== "declined" && <div className="btn-row"><button className="btn btn-secondary" onClick={() => void enableCamera()} disabled={stage !== "idle" && stage !== "error"}>{stage === "error" ? "Retry camera" : "Allow camera check"}</button><button className="btn btn-ghost" onClick={() => { setStage("declined"); onCamera(null); }}>Continue without camera</button></div>}
      </section>
    </div>
    <div className="assess-actions"><span className="t-small">{cameraOn && !ready ? "Keep still for a few seconds while samples are collected." : ""}</span><button className="btn btn-primary btn-lg" disabled={cameraOn && !ready} onClick={() => onContinue(handle.current)}>Continue to calibration</button></div>
  </div>;
}
