/**
 * Local photo measurements for the eye-alignment and pupil-reflex screens.
 *
 * Everything here runs in the browser on one captured frame. Only the numbers
 * returned by `measureCornealReflexes` / `measurePupilColours` are sent to IRIS;
 * the frame itself never leaves the page and is discarded afterwards.
 *
 * Eye location uses the same self-hosted Face Landmarker as the position check
 * (iris landmarks 468-477). Laterality is decided by image position, not landmark
 * index: a webcam frame is not mirrored, so the subject's RIGHT eye has the
 * smaller x coordinate.
 */

import { installMediaPipeLogFilter } from "./mediapipe-log";
import type { EyeReflexMeasurement, PupilMeasurement } from "@iris/api-client";

type Landmark = { x: number; y: number; z?: number };
type Landmarker = import("@mediapipe/tasks-vision").FaceLandmarker;

export type EyeRegion = { cx: number; cy: number; radius: number };
export type LocatedEyes = { right: EyeRegion; left: EyeRegion; faceCount: number };

let landmarkerPromise: Promise<Landmarker> | null = null;

/** Loads the Face Landmarker in IMAGE mode once per page. Throws with a plain message. */
export function loadPhotoLandmarker(): Promise<Landmarker> {
  if (!landmarkerPromise) {
    landmarkerPromise = (async () => {
      let vision: typeof import("@mediapipe/tasks-vision");
      installMediaPipeLogFilter();
      try { vision = await import("@mediapipe/tasks-vision"); } catch { throw new Error("The local face-landmark runtime could not be loaded."); }
      const { FaceLandmarker, FilesetResolver } = vision;
      const wasm = await FilesetResolver.forVisionTasks("/mediapipe/wasm").catch(() => { throw new Error("The local face-landmark runtime failed to load."); });
      const response = await fetch("/mediapipe/models/face_landmarker.task", { cache: "force-cache" }).catch(() => { throw new Error("The face-landmark model could not be fetched."); });
      if (!response.ok) throw new Error(`The face-landmark model is unavailable (HTTP ${response.status}).`);
      const modelAssetBuffer = new Uint8Array(await response.arrayBuffer());
      if (modelAssetBuffer.byteLength < 1_000_000) throw new Error("The face-landmark model file is incomplete.");
      const options = { baseOptions: { modelAssetBuffer }, runningMode: "IMAGE", numFaces: 2, outputFaceBlendshapes: false, outputFacialTransformationMatrixes: false } as const;
      try {
        return await FaceLandmarker.createFromOptions(wasm, { ...options, baseOptions: { ...options.baseOptions, delegate: "GPU" } });
      } catch {
        return await FaceLandmarker.createFromOptions(wasm, { ...options, baseOptions: { ...options.baseOptions, delegate: "CPU" } });
      }
    })();
    landmarkerPromise.catch(() => { landmarkerPromise = null; });
  }
  return landmarkerPromise;
}

function irisRegion(points: Landmark[], indices: number[], width: number, height: number): EyeRegion {
  const [centreIndex, ...ring] = indices;
  const centre = points[centreIndex]!;
  const cx = centre.x * width;
  const cy = centre.y * height;
  const radius = ring.reduce((sum, index) => sum + Math.hypot(points[index]!.x * width - cx, points[index]!.y * height - cy), 0) / ring.length;
  return { cx, cy, radius };
}

/** Finds both irises in a frame. Returns null when there is not exactly one face. */
export function locateEyes(landmarker: Landmarker, canvas: HTMLCanvasElement): LocatedEyes | null {
  const result = landmarker.detect(canvas);
  const faces = result.faceLandmarks ?? [];
  if (faces.length !== 1) return { right: { cx: 0, cy: 0, radius: 0 }, left: { cx: 0, cy: 0, radius: 0 }, faceCount: faces.length };
  const points = faces[0] as Landmark[];
  if (points.length < 478) return null;
  const a = irisRegion(points, [468, 469, 470, 471, 472], canvas.width, canvas.height);
  const b = irisRegion(points, [473, 474, 475, 476, 477], canvas.width, canvas.height);
  // Subject's right eye appears on the image's left in an unmirrored webcam frame.
  const [right, left] = a.cx < b.cx ? [a, b] : [b, a];
  return { right, left, faceCount: 1 };
}

function luminance(data: Uint8ClampedArray, offset: number): number {
  return 0.2126 * data[offset]! + 0.7152 * data[offset + 1]! + 0.0722 * data[offset + 2]!;
}

/** Mean luminance of the whole frame (0-255), used as the ambient-light proxy. */
export function frameBrightness(context: CanvasRenderingContext2D, width: number, height: number): number {
  const { data } = context.getImageData(0, 0, width, height);
  let sum = 0;
  let count = 0;
  for (let offset = 0; offset < data.length; offset += 16) { sum += luminance(data, offset); count++; }
  return count ? sum / count : 0;
}

/**
 * Corneal light reflex: the brightest compact spot inside the iris. Returns its
 * offset from the iris centre in iris radii (x to the image's right, y down).
 */
export function measureCornealReflex(context: CanvasRenderingContext2D, eye: EyeRegion): EyeReflexMeasurement {
  const r = eye.radius;
  if (r < 4) return { reflex_found: false, iris_radius_px: Math.max(r, 0), reflex_dx: 0, reflex_dy: 0 };
  const x0 = Math.max(0, Math.floor(eye.cx - r));
  const y0 = Math.max(0, Math.floor(eye.cy - r));
  const size = Math.ceil(r * 2) + 1;
  const image = context.getImageData(x0, y0, size, size);
  const { data, width } = image;
  let max = 0;
  const inside: number[] = [];
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < width; x++) {
      const px = x0 + x - eye.cx;
      const py = y0 + y - eye.cy;
      if (px * px + py * py > r * r * 0.81) continue;
      const offset = (y * width + x) * 4;
      inside.push(offset);
      const lum = luminance(data, offset);
      if (lum > max) max = lum;
    }
  }
  if (max < 190 || inside.length === 0) return { reflex_found: false, iris_radius_px: r, reflex_dx: 0, reflex_dy: 0 };
  let sx = 0; let sy = 0; let n = 0;
  for (const offset of inside) {
    if (luminance(data, offset) < max - 30) continue;
    const index = offset / 4;
    sx += index % width; sy += Math.floor(index / width); n++;
  }
  // A "reflex" covering a large share of the iris is glare (glasses, overexposure), not a reflex.
  if (n === 0 || n > inside.length * 0.2) return { reflex_found: false, iris_radius_px: r, reflex_dx: 0, reflex_dy: 0 };
  const cx = x0 + sx / n;
  const cy = y0 + sy / n;
  return { reflex_found: true, iris_radius_px: round(r), reflex_dx: round((cx - eye.cx) / r, 4), reflex_dy: round((cy - eye.cy) / r, 4) };
}

/** Mean colour inside the pupil (central ~45% of the iris radius), excluding specular highlights. */
export function measurePupilColour(context: CanvasRenderingContext2D, eye: EyeRegion): PupilMeasurement {
  const r = eye.radius;
  const pupil = r * 0.45;
  if (r < 4) return { pupil_found: false, pupil_radius_px: 0, mean_rgb: [0, 0, 0] };
  const x0 = Math.max(0, Math.floor(eye.cx - pupil));
  const y0 = Math.max(0, Math.floor(eye.cy - pupil));
  const size = Math.ceil(pupil * 2) + 1;
  const { data, width, height } = context.getImageData(x0, y0, size, size);
  let sr = 0; let sg = 0; let sb = 0; let n = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const px = x0 + x - eye.cx;
      const py = y0 + y - eye.cy;
      if (px * px + py * py > pupil * pupil) continue;
      const offset = (y * width + x) * 4;
      if (luminance(data, offset) > 200) continue; // specular highlight, not the reflex colour
      sr += data[offset]!; sg += data[offset + 1]!; sb += data[offset + 2]!; n++;
    }
  }
  if (n < 20) return { pupil_found: false, pupil_radius_px: round(pupil), mean_rgb: [0, 0, 0] };
  return { pupil_found: true, pupil_radius_px: round(pupil), mean_rgb: [round(sr / n, 1), round(sg / n, 1), round(sb / n, 1)] };
}

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
