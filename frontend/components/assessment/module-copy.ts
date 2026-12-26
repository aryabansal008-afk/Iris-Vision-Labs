import type { AssessmentModuleCode } from "@iris/api-client";

export type ModuleCopy = {
  title: string;
  short: string;
  minutes: string;
  perEye: boolean;
  instructions: string[];
  glasses: string;
  response: string;
  /** Needs the webcam; offered as an opt-in on the intro step. */
  camera?: boolean;
  /** Runs at the person's measured distance position rather than at 40 cm. */
  distance?: boolean;
};

export const MODULE_COPY: Record<AssessmentModuleCode, ModuleCopy> = {
  near_visual_acuity: {
    title: "Near visual acuity",
    short: "How small a letter you can read at 40 cm.",
    minutes: "4–6 min",
    perEye: true,
    instructions: [
      "Sit so your eyes are 40 cm from the screen, the distance you measured.",
      "A capital E appears. Choose the direction its open side faces; all four directions are always possible.",
      "Letters shrink when you answer well and grow when you miss. Guess if you can make out any shape; if the letter is just a blur, choose \u201cI can\u2019t see the letter\u201d (N), which counts as a miss.",
    ],
    glasses: "Wear the glasses or contact lenses you normally use for reading. The report records this as corrected near acuity.",
    response: "Arrow keys or the four buttons; N when the letter is just a blur.",
  },
  distance_visual_acuity: {
    title: "Distance visual acuity",
    short: "The classic far chart: letters sized for the distance you measured (1.5–6 m).",
    minutes: "4–6 min",
    perEye: true,
    distance: true,
    instructions: [
      "Move to the distance you measured, directly in front of the screen (or facing the mirror if you chose the mirror set-up).",
      "A capital E appears. Press the arrow key that matches the direction its open side faces. All four directions are always possible.",
      "Letters shrink when you answer well and grow when you miss. Guess if you can make out any shape; that is part of the method. If the letter is just a blur, press N for \u201cI can\u2019t see the letter\u201d, which counts as a miss.",
    ],
    glasses: "Wear your distance glasses or contact lenses if you have them. The report records this as corrected distance acuity.",
    response: "Arrow keys on a keyboard you can reach (the laptop on your lap, or a wireless keyboard); the on-screen buttons also work. N means \u201cI can\u2019t see the letter\u201d.",
  },
  contrast_sensitivity: {
    title: "Contrast sensitivity",
    short: "How faint a large letter can get before it disappears.",
    minutes: "3–5 min",
    perEye: true,
    instructions: [
      "Stay at the same 40 cm distance.",
      "A large E appears and gets fainter in steps. Choose the direction of its open side.",
      "If you can still make out the letter, guess its direction. If it has disappeared completely, choose \u201cI can\u2019t see the letter\u201d; that counts as a miss, and missing a level ends the test for that eye.",
    ],
    glasses: "Wear your usual reading correction.",
    response: "Arrow keys or the four buttons; N or the \u201cI can\u2019t see the letter\u201d button when the E has disappeared.",
  },
  colour_vision: {
    title: "Colour vision",
    short: "Fourteen dotted plates with a hidden number.",
    minutes: "2–3 min",
    perEye: false,
    instructions: [
      "Keep both eyes open for this one.",
      "A circle of coloured dots appears. Choose the number you see, or \u201cI can\u2019t see a number\u201d if you see none.",
      "Do not tilt the screen or change its brightness between plates.",
    ],
    glasses: "Wear your usual correction. Remove tinted lenses.",
    response: "Tap or click a number.",
  },
  amsler_grid: {
    title: "Amsler grid",
    short: "A square grid: do any lines look wavy, blurred or missing?",
    minutes: "1–2 min",
    perEye: true,
    instructions: [
      "Sit about 30 cm from the screen and keep looking only at the centre dot.",
      "Without moving your gaze, notice whether any lines look wavy, bent, blurred or missing.",
      "Use the arrow keys to move the highlight to those squares and press Space to mark them, or click them. Then say whether the centre dot stayed visible.",
    ],
    glasses: "Wear your reading glasses if you use them.",
    response: "Arrow keys and Space, or click squares; then a button.",
  },
  eye_alignment: {
    title: "Eye alignment photo",
    short: "One webcam photo: does the screen's reflection sit at the same spot in both eyes?",
    minutes: "1 min",
    perEye: false,
    camera: true,
    instructions: [
      "Sit about 50 cm from the screen with your face lit by it; remove glasses if you can.",
      "Look straight at the camera lens, both eyes wide open, and press Capture.",
      "IRIS measures where the bright reflection sits inside each iris, on your device. No photo is uploaded or kept.",
    ],
    glasses: "Remove glasses if you can; lenses add their own reflections.",
    response: "One button; retake if the preview looks wrong.",
  },
  red_reflex: {
    title: "Pupil reflex photo",
    short: "In a dark room, one photo while the screen flashes white.",
    minutes: "1–2 min",
    perEye: false,
    camera: true,
    instructions: [
      "Turn the room lights off and wait a few seconds so your pupils widen.",
      "Sit about 40 cm from the screen, glasses off, and look at the camera lens.",
      "The screen turns white for a moment and the photo is taken. IRIS compares the colour inside your two pupils, on your device only.",
    ],
    glasses: "Glasses off; lenses reflect the flash.",
    response: "One button; retake if the preview looks wrong.",
  },
  astigmatism: {
    title: "Astigmatism screen",
    short: "Whether some lines on a clock dial look darker than others.",
    minutes: "1–2 min",
    perEye: true,
    instructions: [
      "Look at the centre of the dial from your 40 cm position.",
      "If every line looks equally dark, choose 'All equal'. Otherwise choose the clock position of the darkest line.",
      "You will be asked twice per eye so IRIS can check the answers agree.",
    ],
    glasses: "Do this without glasses or contact lenses if you can remove them safely; otherwise keep them on and note it.",
    response: "Tap or click a clock position.",
  },
};

/** Canonical order: the person moves back once for the distance chart, then stays near. */
export const MODULE_ORDER: AssessmentModuleCode[] = [
  "distance_visual_acuity",
  "near_visual_acuity",
  "colour_vision",
  "contrast_sensitivity",
  "astigmatism",
  "amsler_grid",
  "eye_alignment",
  "red_reflex",
];
export const DEFAULT_MODULES: AssessmentModuleCode[] = MODULE_ORDER.filter((m) => !MODULE_COPY[m].camera);

export const ENVIRONMENT_CHECKS = [
  { id: "room_lighting_even", label: "The room is evenly lit, with no lamp or window glare on the screen." },
  { id: "screen_free_of_glare", label: "I can see the screen without reflections." },
  { id: "screen_brightness_at_max", label: "Screen brightness is at maximum and night-shift or colour filters are off." },
  { id: "browser_fullscreen", label: "The browser is full screen and zoom is at 100%." },
] as const;
