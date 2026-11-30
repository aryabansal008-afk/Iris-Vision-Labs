"""Backend-owned English Scan copy and interaction labels."""

from typing import Any

SCAN_GUIDE_CONTENT_VERSION = "iris-scan-guide-v1"

SCAN_GUIDE: dict[str, Any] = {
    "content_version": SCAN_GUIDE_CONTENT_VERSION,
    "title": "A calm first look at your vision",
    "eyebrow": "IRIS SCAN · EXPERIMENTAL PILOT",
    "summary": (
        "A short, single-device visual screening experiment. It records how you respond to "
        "simple shapes at a measured screen distance."
    ),
    "session_time_note": (
        "Timing varies with responses. Each eye may have up to 40 brief trials; "
        "you can stop at any time."
    ),
    "limitations": [
        "This software pilot is not clinically validated and cannot diagnose an eye condition.",
        "It does not calculate spectacle power or tell you which glasses or contacts to use.",
        "Do not use this report to make a care or eyewear decision.",
    ],
    "requirements": [
        "A laptop in landscape orientation with its built-in camera.",
        "A physical ruler for the screen reference and a tape measure for your viewing distance.",
        "A comfortably lit room and a screen without glare.",
        "For the distance pilot, a clear 4 metre space in front of the screen.",
    ],
    "modules": {
        "near_visual_acuity": {
            "label": "Near vision",
            "description": "A short-range, two-choice shape task at a measured 40 cm.",
            "viewing_distance_mm": 400,
            "response_modes": ["keyboard", "voice"],
        },
        "distance_visual_acuity": {
            "label": "Distance vision",
            "description": "A two-choice shape task at a measured 4 metre distance.",
            "response_note": (
                "Distance responses need browser speech recognition. "
                "Audio may be handled by your browser's provider; IRIS does not store recordings."
            ),
            "viewing_distance_mm": 4000,
            "response_modes": ["voice"],
        },
    },
    "stages": [
        {"id": "welcome", "label": "Welcome"},
        {"id": "consent", "label": "Consent"},
        {"id": "readiness", "label": "Device check"},
        {"id": "calibration", "label": "Screen & distance"},
        {"id": "camera", "label": "Position"},
        {"id": "preparation", "label": "Eye preparation"},
        {"id": "testing", "label": "Screening"},
        {"id": "report", "label": "Report"},
    ],
    "calibration": {
        "reference_title": "Measure the visible screen panel",
        "reference_instructions": (
            "Use a physical ruler to measure the active display panel from edge to edge, "
            "excluding the bezel. Enter that width in millimetres. IRIS does not photograph "
            "the ruler or display."
        ),
        "display_width_instructions": (
            "Measure only the active display panel, not its bezel, and use the same display "
            "throughout the screening."
        ),
        "distance_instructions": (
            "Use a tape measure from the screen surface to your eye position. The camera does "
            "not measure distance. Keep the same seat and screen position after calibration."
        ),
        "environment_instructions": (
            "These room and screen checks are your own observations. The browser cannot measure "
            "light level or screen luminance."
        ),
    },
    "camera": {
        "title": "Settle into a steady position",
        "privacy": (
            "Camera frames and face landmarks stay in this browser. IRIS sends only a small "
            "summary of face visibility and relative movement. It cannot measure your physical "
            "distance from the screen."
        ),
        "permission_denied": (
            "Camera access was not granted. You can retry in browser settings; this screening "
            "cannot continue without the local position check."
        ),
        "closer": (
            "Your face looks farther away than at calibration. Return to your tape-measured mark."
        ),
        "farther": (
            "Your face looks closer than at calibration. Return to your tape-measured mark."
        ),
        "hold": "Your face is steady at the calibrated position.",
        "not_detected": "Move into the camera view and keep your face centered.",
    },
    "environment_checks": [
        {"id": "room_lighting_even", "label": "The room lighting looks even to me."},
        {"id": "screen_free_of_glare", "label": "I do not see glare on the screen."},
        {
            "id": "screen_brightness_at_max",
            "label": "My screen brightness is at its highest setting.",
        },
        {"id": "browser_fullscreen", "label": "The browser is in full-screen mode."},
    ],
    "eye_preparation": {
        "right": {
            "label": "Right eye",
            "instruction": (
                "Cover your left eye gently. Do not press on the eye. Keep your right eye open."
            ),
        },
        "left": {
            "label": "Left eye",
            "instruction": (
                "Cover your right eye gently. Do not press on the eye. Keep your left eye open."
            ),
        },
    },
    "testing": {
        "prompt": "Which way does the open side of the shape point?",
        "keyboard_help": "Use the arrow keys or choose one of the labelled buttons.",
        "voice_help": (
            "Voice responses use your browser's speech-recognition feature. Depending on your "
            "browser, audio may be processed by its speech provider. IRIS does not send or store "
            "recordings. You can use buttons instead."
        ),
        "position_changed": (
            "Your position changed. The screening is paused. Recheck your measured screen "
            "distance and recalibrate before continuing."
        ),
    },
    "calibration_messages": {
        "invalid_display_dimensions": (
            "Screen measurement is outside the supported range. "
            "Check the visible panel width and retry."
        ),
        "viewing_distance_outside_protocol_range": (
            "Measured distance is outside this pilot's range. Re-measure from screen to eye."
        ),
        "browser_visual_zoom_active": (
            "Browser zoom changed the display scale. Return to 100% zoom and recalibrate."
        ),
        "environment_check_not_passed": (
            "Confirm the room and screen conditions before calibrating."
        ),
        "camera_permission_denied": "Allow camera access for the local position check, then retry.",
        "insufficient_camera_samples": (
            "Keep the local camera check running until at least 10 new video frames have been "
            "processed, then try calibration again."
        ),
        "relative_position_not_stable": (
            "Keep your face centered and return to your measured seat position."
        ),
        "face_not_consistently_detected": "Move into the camera view and keep your face visible.",
        "camera_exposure_outside_engineering_band": (
            "Adjust room or camera lighting, then repeat the local position check."
        ),
        "viewport_cannot_fit_largest_protocol_optotype": (
            "This display cannot fit the largest stimulus. Use a larger laptop viewport."
        ),
        "display_cannot_render_protocol_optotype_range": (
            "This display cannot render the supported stimulus sizes."
        ),
        "insufficient_native_display_resolution": (
            "The display resolution is insufficient for this pilot."
        ),
    },
    "report_guidance": (
        "If you have concerns about your vision, contact a qualified eye-care professional for "
        "an appropriate examination. This pilot cannot determine what care you need."
    ),
    "assistant": {
        "label": "IRIS Guide",
        "button": "Explain this step",
        "privacy": (
            "Only the current step or calibration reason is shared. "
            "No camera data or personal identifier is sent."
        ),
        "unavailable": (
            "AI assistance is unavailable. Use the reviewed instructions here; "
            "your screening state is unchanged."
        ),
    },
}
