"use client";

import { useState } from "react";
import { AlertTriangle, FlipHorizontal2, MoveHorizontal, Ruler } from "lucide-react";
import type { ExamCalibration } from "@iris/api-client";
import { ENVIRONMENT_CHECKS } from "@/components/assessment/module-copy";
import { readBrowserGeometry, type PositionMonitorSummary } from "@/lib/examination/device";

const REASON_TEXT: Record<string, string> = {
  viewing_distance_outside_protocol_range: "The near tests run at 40 cm and the distance chart at 1.5 to 6 m. Check the distances entered.",
  browser_visual_zoom_active: "Browser zoom is not at 100%. Reset zoom and try again.",
  environment_check_not_passed: "Confirm every room and screen condition.",
  insufficient_camera_samples: "The camera check needs a few more seconds of samples.",
  relative_position_not_stable: "You moved during the camera check. Return to your measured seat.",
  face_not_consistently_detected: "Your face was not in view for most of the check.",
  camera_exposure_outside_engineering_band: "The camera image is too dark or too bright. Adjust the room lighting.",
  invalid_display_dimensions: "The screen width entered does not match this display.",
  viewport_cannot_fit_largest_protocol_optotype: "The browser window is too small for the largest letter. Use full screen.",
  display_cannot_render_protocol_optotype_range: "This display cannot show the full range of letter sizes at 40 cm.",
  insufficient_native_display_resolution: "The display resolution is too low for the smallest letters.",
};
const MODULE_LABEL: Record<string, string> = { near_visual_acuity: "Near chart", distance_visual_acuity: "Distance chart" };
function describeReason(reason: string): string {
  const [prefix, code] = reason.includes(":") ? reason.split(":", 2) : [null, reason];
  const text = REASON_TEXT[code!] ?? code;
  return prefix && MODULE_LABEL[prefix] ? `${MODULE_LABEL[prefix]}: ${text}` : text!;
}
const MIN_DISTANCE_CM = 150;
const MAX_DISTANCE_CM = 600;

export function CalibrationStep({ busy, reasons, serverError, cameraSummary, needsDistance, onSubmit }: { busy: boolean; reasons: string[]; serverError: string; cameraSummary: () => PositionMonitorSummary | null; needsDistance: boolean; onSubmit: (calibration: ExamCalibration) => void }) {
  const [width, setWidth] = useState("");
  const [widthConfirmed, setWidthConfirmed] = useState(false);
  const [distanceConfirmed, setDistanceConfirmed] = useState(false);
  const [mirror, setMirror] = useState(false);
  const [farCm, setFarCm] = useState("250");
  const [toMirrorCm, setToMirrorCm] = useState("125");
  const [mirrorToScreenCm, setMirrorToScreenCm] = useState("125");
  const [farConfirmed, setFarConfirmed] = useState(false);
  const farTotalCm = mirror ? Number(toMirrorCm) + Number(mirrorToScreenCm) : Number(farCm);
  const [environment, setEnvironment] = useState<Record<string, boolean>>({});
  const [localError, setLocalError] = useState("");

  function submit() {
    setLocalError("");
    const mm = Number(width);
    if (!Number.isFinite(mm) || mm <= 100 || mm > 1200) { setLocalError("Enter the visible panel width in millimetres (101 to 1200)."); return; }
    if (!widthConfirmed || !distanceConfirmed) { setLocalError("Confirm both measurements."); return; }
    if (needsDistance) {
      if (!Number.isFinite(farTotalCm) || farTotalCm < MIN_DISTANCE_CM || farTotalCm > MAX_DISTANCE_CM) { setLocalError(`The distance chart needs a total path of ${MIN_DISTANCE_CM} to ${MAX_DISTANCE_CM} cm${mirror ? " (eyes to mirror plus mirror to screen)" : ""}.`); return; }
      if (!farConfirmed) { setLocalError("Confirm the distance-chart measurement."); return; }
    }
    if (ENVIRONMENT_CHECKS.some((check) => !environment[check.id])) { setLocalError("Confirm every room and screen condition."); return; }
    let geometry;
    try { geometry = readBrowserGeometry(); } catch (e) { setLocalError((e as Error).message); return; }
    const camera = cameraSummary();
    onSubmit({
      display_width_mm: mm,
      screen_css_width: geometry.screenCssWidth,
      screen_css_height: geometry.screenCssHeight,
      viewport_css_width: geometry.viewportCssWidth,
      viewport_css_height: geometry.viewportCssHeight,
      device_pixel_ratio: geometry.devicePixelRatio,
      visual_viewport_scale: geometry.visualViewportScale,
      viewing_distance_mm: 400,
      distance_viewing_distance_mm: needsDistance ? Math.round(farTotalCm * 10) : null,
      mirror: needsDistance && mirror,
      device_orientation: geometry.deviceOrientation,
      environment: { room_lighting_even: !!environment.room_lighting_even, screen_free_of_glare: !!environment.screen_free_of_glare, screen_brightness_at_max: !!environment.screen_brightness_at_max, browser_fullscreen: !!environment.browser_fullscreen },
      camera_access_granted: !!camera?.cameraAccessGranted,
      camera_relative_position_stable: !!camera?.cameraRelativePositionStable,
      camera_sample_count: camera?.sampleCount ?? 0,
      camera_face_present_fraction: camera?.cameraFacePresentFraction ?? 0,
      camera_exposure_in_band: !!camera?.cameraExposureInBand,
    });
  }
  const problems = [...reasons.map(describeReason), ...(serverError ? [serverError] : []), ...(localError ? [localError] : [])];

  return <div className="assess-panel fade-in">
    <div><p className="t-label">Step 3 · Calibration</p><h1 className="t-display">Measure the screen, then your seat</h1><p className="t-body" style={{ marginTop: 10 }}>IRIS converts your screen width into millimetres per pixel so letters are the right physical size. The browser cannot measure this itself.</p></div>
    <div className="grid grid-2">
      <section className="card form-stack">
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}><Ruler size={20} style={{ color: "var(--accent)" }} /><h2 className="t-subtitle">Visible screen width</h2></div>
        <p className="t-small">Measure the lit part of the panel from left edge to right edge, excluding the bezel.</p>
        <div className="field"><label htmlFor="width">Width in millimetres</label><input id="width" inputMode="numeric" type="number" min={101} max={1200} step={1} value={width} onChange={(e) => setWidth(e.target.value)} placeholder="e.g. 300" /></div>
        <label className="check"><input type="checkbox" checked={widthConfirmed} onChange={(e) => setWidthConfirmed(e.target.checked)} />I measured the panel with a physical ruler.</label>
      </section>
      <section className="card form-stack">
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}><MoveHorizontal size={20} style={{ color: "var(--accent)" }} /><h2 className="t-subtitle">Near viewing distance: 40 cm</h2></div>
        <p className="t-small">Use a tape measure from the screen to your eyes. Mark the seat position and return to it after any break. The camera, if enabled, only notices relative movement.</p>
        <label className="check"><input type="checkbox" checked={distanceConfirmed} onChange={(e) => setDistanceConfirmed(e.target.checked)} />My eyes are 40 cm from the screen, measured with a tape.</label>
      </section>
    </div>
    {needsDistance && <section className="card form-stack">
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}><FlipHorizontal2 size={20} style={{ color: "var(--accent)" }} /><h2 className="t-subtitle">Distance chart position</h2></div>
      <p className="t-small">The far chart works at any measured distance from 1.5 to 6 m; the letters are scaled to it. Farther is better because the eye relaxes its focus. If the room is small, a mirror folds the path: sit facing a wall mirror with the screen behind or beside you, and IRIS shows the letters mirrored so their reflection reads correctly. Keep the keyboard within reach either way.</p>
      <label className="check"><input type="checkbox" checked={mirror} onChange={(e) => setMirror(e.target.checked)} />I will watch the screen in a mirror (optional)</label>
      {mirror ? <div className="grid grid-2">
        <div className="field"><label htmlFor="to-mirror">Eyes to mirror, centimetres</label><input id="to-mirror" inputMode="numeric" type="number" min={30} max={600} step={1} value={toMirrorCm} onChange={(e) => setToMirrorCm(e.target.value)} /></div>
        <div className="field"><label htmlFor="mirror-to-screen">Mirror to screen, centimetres</label><input id="mirror-to-screen" inputMode="numeric" type="number" min={30} max={600} step={1} value={mirrorToScreenCm} onChange={(e) => setMirrorToScreenCm(e.target.value)} /></div>
      </div> : <div className="field" style={{ maxWidth: 320 }}><label htmlFor="far">Eyes to screen, centimetres</label><input id="far" inputMode="numeric" type="number" min={MIN_DISTANCE_CM} max={MAX_DISTANCE_CM} step={1} value={farCm} onChange={(e) => setFarCm(e.target.value)} /></div>}
      <p className="t-small" aria-live="polite">Total path: <b>{Number.isFinite(farTotalCm) ? `${(farTotalCm / 100).toFixed(2)} m` : "—"}</b>{mirror ? " (eyes → mirror → screen)" : ""}. Accepted: 1.5–6 m.</p>
      <label className="check"><input type="checkbox" checked={farConfirmed} onChange={(e) => setFarConfirmed(e.target.checked)} />I measured this path with a tape and marked the spot where I will stand or sit.</label>
    </section>}
    <section className="card form-stack">
      <h2 className="t-subtitle">Room and screen conditions</h2>
      <div className="grid grid-2">{ENVIRONMENT_CHECKS.map((check) => <label key={check.id} className="check"><input type="checkbox" checked={!!environment[check.id]} onChange={(e) => setEnvironment({ ...environment, [check.id]: e.target.checked })} />{check.label}</label>)}</div>
    </section>
    {problems.length > 0 && <div className="alert alert-bad" role="alert"><AlertTriangle size={16} /><div>{problems.map((p) => <div key={p}>{p}</div>)}</div></div>}
    <div className="assess-actions"><span className="t-small">{cameraSummary()?.cameraAccessGranted ? "Camera position check is active" : "Camera check not in use"}</span><button className="btn btn-primary btn-lg" onClick={submit} disabled={busy}>{busy ? <span className="spinner" /> : "Calibrate and continue"}</button></div>
  </div>;
}
