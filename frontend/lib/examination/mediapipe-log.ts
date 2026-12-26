/**
 * MediaPipe's WebAssembly runtime writes its start-up notes to stderr, which Emscripten
 * forwards to console.error, for example:
 *   "INFO: Created TensorFlow Lite XNNPACK delegate for CPU."
 *   "W0000 00:00:1735… landmark_projection_calculator.cc:186] Using NORM_RECT without IMAGE_DIMENSIONS …"
 * They are not failures, but the Next.js development overlay reports every console.error
 * as an error. This filter, installed once before MediaPipe loads, downgrades only those
 * informational and warning lines to console.debug (still visible under "Verbose" in
 * DevTools). Anything else, including MediaPipe lines marked E or F (error, fatal), is
 * passed through unchanged.
 */
const MEDIAPIPE_NOTE = /^(INFO: |[IW]\d{4} \d\d:\d\d:\d\d\.\d+ )/;
const MEDIAPIPE_TEXT = /^(INFO: Created TensorFlow Lite|Graph successfully started running|GL version:|OpenGL error checking is disabled)/;

let installed = false;

export function installMediaPipeLogFilter() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  for (const level of ["error", "warn"] as const) {
    const original = console[level].bind(console);
    console[level] = (...args: unknown[]) => {
      const first = args[0];
      if (typeof first === "string" && (MEDIAPIPE_NOTE.test(first) || MEDIAPIPE_TEXT.test(first))) {
        console.debug("[mediapipe]", ...args);
        return;
      }
      original(...args);
    };
  }
}
