"use client";

import { installMediaPipeLogFilter } from "./mediapipe-log";

export type BrowserGeometry = {
  screenCssWidth: number;
  screenCssHeight: number;
  viewportCssWidth: number;
  viewportCssHeight: number;
  devicePixelRatio: number;
  visualViewportScale: number;
  deviceOrientation: "landscape-primary" | "landscape-secondary";
};

export type PositionMonitorSummary = {
  cameraAccessGranted: boolean;
  cameraRelativePositionStable: boolean;
  cameraFacePresentFraction: number;
  cameraExposureInBand: boolean;
  sampleCount: number;
  relativeFaceSizeRatio: number | null;
  relativeDirection: "closer" | "farther" | "steady" | "unknown";
};

export type CameraInitializationStage =
  | "checking"
  | "permission"
  | "runtime"
  | "model"
  | "preview"
  | "detecting"
  | "error";

export function cameraInitializationMessage(error: unknown): string {
  const value = error as Error & { name?: string };
  const name = value?.name ?? "";
  const message = value?.message ?? "";
  if (name === "NotAllowedError" || name === "PermissionDeniedError") return "Camera access was not granted. Allow camera access for this site in your browser settings, then retry.";
  if (name === "NotFoundError" || name === "DevicesNotFoundError") return "No camera was found. Connect or enable a camera, then retry.";
  if (name === "NotReadableError" || name === "TrackStartError" || name === "AbortError") return "The camera could not start. Close other apps or tabs using it, then retry.";
  if (/camera access is unavailable in this browser/i.test(message)) return "This browser does not expose camera access. Try a supported browser on HTTPS or localhost.";
  if (name === "OverconstrainedError") return "This camera cannot provide a supported video mode. Try another camera.";
  if (name === "SecurityError" || /secure context|https|localhost/i.test(message)) return "Camera access requires a secure page. Open IRIS on localhost or HTTPS.";
  if (/model|face_landmarker\.task/i.test(message)) return "The local face-position model could not be loaded. Check that the app is fully running, then retry.";
  if (/wasm|vision runtime|mediapipe|face landmarker could not initialize/i.test(message)) return "The local vision runtime could not start. Refresh the page to load its files again, then retry.";
  if (/play\(\)|video/i.test(message)) return "The camera opened, but its preview did not start. Check browser camera settings and retry.";
  return "The local camera check could not start. Check browser camera access and that the app is running, then retry.";
}

export function readBrowserGeometry(): BrowserGeometry {
  if (typeof window === "undefined") throw new Error("Browser geometry is only available in a browser.");
  const orientation = screen.orientation?.type;
  if (orientation !== "landscape-primary" && orientation !== "landscape-secondary") {
    throw new Error("IRIS pilot testing requires a landscape laptop display.");
  }
  return {
    screenCssWidth: screen.width,
    screenCssHeight: screen.height,
    viewportCssWidth: window.innerWidth,
    viewportCssHeight: window.innerHeight,
    devicePixelRatio: window.devicePixelRatio,
    visualViewportScale: window.visualViewport?.scale ?? 1,
    deviceOrientation: orientation,
  };
}

export async function deviceConfigurationFingerprint(geometry = readBrowserGeometry()): Promise<string> {
  const normalized = [
    geometry.screenCssWidth,
    geometry.screenCssHeight,
    geometry.viewportCssWidth,
    geometry.viewportCssHeight,
    geometry.devicePixelRatio.toFixed(4),
    geometry.visualViewportScale.toFixed(4),
    geometry.deviceOrientation,
  ].join("|");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(normalized));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * Runs face-relative movement and camera-exposure heuristics locally. The model result,
 * frames, face landmarks, and mesh are never returned, uploaded, or persisted.
 * Relative movement does not estimate physical viewing distance.
 */
export async function startPositionMonitor(
  onProgress: (sampleCount: number, facePresent: boolean, detectedFaceCount: number) => void,
  onStage: (stage: CameraInitializationStage, video?: HTMLVideoElement) => void = () => {},
  signal?: AbortSignal,
): Promise<{
  video: HTMLVideoElement;
  snapshot: () => PositionMonitorSummary;
  stop: () => PositionMonitorSummary;
}> {
  onStage("checking");
  if (signal?.aborted) throw new DOMException("Camera initialization cancelled.", "AbortError");
  if (!window.isSecureContext) throw new Error("Camera access requires a secure context such as localhost or HTTPS.");
  if (!navigator.mediaDevices?.getUserMedia) throw new Error("Camera access is unavailable in this browser.");

  onStage("permission");
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "user", width: { ideal: 320 }, height: { ideal: 240 } } });
  if (signal?.aborted) {
    for (const track of stream.getTracks()) track.stop();
    throw new DOMException("Camera initialization cancelled.", "AbortError");
  }
  const video = document.createElement("video");
  video.autoplay = true;
  video.muted = true;
  video.playsInline = true;
  video.srcObject = stream;
  onStage("preview", video);

  const canvas = document.createElement("canvas");
  let context: CanvasRenderingContext2D | undefined;
  let landmarker: import("@mediapipe/tasks-vision").FaceLandmarker | undefined;
  let active = true;
  let disposed = false;
  let timer = 0;
  const release = () => {
    if (disposed) return;
    disposed = true;
    active = false;
    window.clearTimeout(timer);
    try { landmarker?.close(); } catch { /* The camera tracks must still be released. */ }
    for (const track of stream.getTracks()) track.stop();
    video.srcObject = null;
    context?.clearRect(0, 0, canvas.width, canvas.height);
  };
  const onAbort = () => release();
  signal?.addEventListener("abort", onAbort, { once: true });
  try {
    if (signal?.aborted) throw new DOMException("Camera initialization cancelled.", "AbortError");
    await video.play();
    if (signal?.aborted) throw new DOMException("Camera initialization cancelled.", "AbortError");
    onStage("runtime", video);
    let vision: typeof import("@mediapipe/tasks-vision");
    try {
      installMediaPipeLogFilter();
      vision = await import("@mediapipe/tasks-vision");
    } catch {
      throw new Error("MediaPipe vision runtime module could not be loaded.");
    }
    if (signal?.aborted) throw new DOMException("Camera initialization cancelled.", "AbortError");
    const { FaceLandmarker, FilesetResolver } = vision;
    canvas.width = 160;
    canvas.height = 120;
    const canvasContext = canvas.getContext("2d", { willReadFrequently: true });
    if (!canvasContext) throw new Error("Local camera quality processing is unavailable.");
    context = canvasContext;
    let wasm: Awaited<ReturnType<typeof FilesetResolver.forVisionTasks>>;
    try {
      wasm = await FilesetResolver.forVisionTasks("/mediapipe/wasm");
    } catch {
      throw new Error("MediaPipe WASM runtime failed to load from the local app.");
    }
    if (signal?.aborted) throw new DOMException("Camera initialization cancelled.", "AbortError");
    onStage("model", video);
    let modelResponse: Response;
    try {
      modelResponse = await fetch("/mediapipe/models/face_landmarker.task", { cache: "force-cache" });
    } catch {
      throw new Error("Face Landmarker model could not be fetched from the local app.");
    }
    if (!modelResponse.ok || /text\/html/i.test(modelResponse.headers.get("content-type") ?? "")) {
      throw new Error(`Face Landmarker model file is unavailable (HTTP ${modelResponse.status}).`);
    }
    const modelAssetBuffer = new Uint8Array(await modelResponse.arrayBuffer());
    if (signal?.aborted) throw new DOMException("Camera initialization cancelled.", "AbortError");
    if (modelAssetBuffer.byteLength < 1_000_000) throw new Error("Face Landmarker model file is incomplete.");
    const options = {
      baseOptions: { modelAssetBuffer },
      runningMode: "VIDEO",
      numFaces: 2,
      outputFaceBlendshapes: false,
      outputFacialTransformationMatrixes: false,
    } as const;
    try {
      landmarker = await FaceLandmarker.createFromOptions(wasm, { ...options, baseOptions: { ...options.baseOptions, delegate: "GPU" } });
    } catch {
      // GPU delegate availability varies by browser/device. Retry once with the
      // supported CPU delegate. The partially created GPU task is not retained.
      try {
        landmarker = await FaceLandmarker.createFromOptions(wasm, { ...options, baseOptions: { ...options.baseOptions, delegate: "CPU" } });
      } catch {
        throw new Error("Face Landmarker could not initialize with GPU or CPU processing.");
      }
    }
    if (signal?.aborted) throw new DOMException("Camera initialization cancelled.", "AbortError");
  } catch (error) {
    release();
    signal?.removeEventListener("abort", onAbort);
    if (!signal?.aborted) onStage("error");
    throw error;
  }

  const activeLandmarker = landmarker;
  if (!activeLandmarker) {
    release();
    signal?.removeEventListener("abort", onAbort);
    throw new Error("Face Landmarker did not initialize.");
  }
  let sampleCount = 0;
  let faceCount = 0;
  let baseline: { x: number; y: number } | null = null;
  let baselineFaceSize: number | null = null;
  let faceSizeRatio: number | null = null;
  let maxRelativeDrift = 0;
  let exposureSamples = 0;
  let exposureInBand = true;
  onStage("detecting", video);
  let lastVideoTime = -1;
  const sample = () => {
    if (!active) return;
    if (video.videoWidth === 0 || video.videoHeight === 0 || video.ended || stream.getVideoTracks().some((track) => track.readyState !== "live")) {
      release();
      onStage("error");
      return;
    }
    if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
      timer = window.setTimeout(sample, 200);
      return;
    }
    if (video.currentTime === lastVideoTime) {
      timer = window.setTimeout(sample, 200);
      return;
    }
    lastVideoTime = video.currentTime;
    sampleCount += 1;
    if (!context) return;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let luminanceSum = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      luminanceSum += 0.2126 * pixels[index]! + 0.7152 * pixels[index + 1]! + 0.0722 * pixels[index + 2]!;
    }
    const meanLuminance = luminanceSum / (pixels.length / 4);
    exposureInBand &&= meanLuminance >= 30 && meanLuminance <= 225;
    exposureSamples += 1;

    let result: ReturnType<typeof activeLandmarker.detectForVideo>;
    try {
      result = activeLandmarker.detectForVideo(video, performance.now());
    } catch {
      release();
      signal?.removeEventListener("abort", onAbort);
      onStage("error");
      return;
    }
    const faces = result.faceLandmarks;
    const face = faces.length === 1 ? faces[0] : undefined;
    onProgress(sampleCount, Boolean(face), faces.length);
    if (face) {
      faceCount += 1;
      const center = {
        x: face.reduce((sum, point) => sum + point.x, 0) / face.length,
        y: face.reduce((sum, point) => sum + point.y, 0) / face.length,
      };
      const xs = face.map((point) => point.x);
      const ys = face.map((point) => point.y);
      const faceSize = Math.max(...xs) - Math.min(...xs);
      baseline ??= center;
      baselineFaceSize ??= faceSize;
      faceSizeRatio = baselineFaceSize > 0 ? faceSize / baselineFaceSize : null;
      maxRelativeDrift = Math.max(maxRelativeDrift, Math.hypot(center.x - baseline.x, center.y - baseline.y));
    }
    timer = window.setTimeout(sample, 200);
  };
  timer = window.setTimeout(sample, 200);

  const snapshot = (): PositionMonitorSummary => ({
    cameraAccessGranted: true,
    cameraRelativePositionStable: sampleCount >= 10 && baseline !== null && maxRelativeDrift <= 0.05 && faceSizeRatio !== null && faceSizeRatio >= 0.95 && faceSizeRatio <= 1.05,
    cameraFacePresentFraction: sampleCount === 0 ? 0 : faceCount / sampleCount,
    cameraExposureInBand: exposureSamples >= 10 && exposureInBand,
    sampleCount,
    relativeFaceSizeRatio: faceSizeRatio,
    relativeDirection: faceSizeRatio === null ? "unknown" : faceSizeRatio > 1.05 ? "closer" : faceSizeRatio < 0.95 ? "farther" : "steady",
  });

  return {
    video,
    snapshot,
    stop: () => {
      release();
      signal?.removeEventListener("abort", onAbort);
      return snapshot();
    },
  };
}
