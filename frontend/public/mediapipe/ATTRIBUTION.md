# MediaPipe Face Landmarker assets

IRIS locally serves the MediaPipe Tasks Vision web runtime from `@mediapipe/tasks-vision` version `1.2.3`. The npm package declares `Apache-2.0`. See the [MediaPipe repository license](https://github.com/google-ai-edge/mediapipe/blob/master/LICENSE) and [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0).

The Face Landmarker task file is the official `face_landmarker/float16/1` model downloaded from Google's MediaPipe model storage. MediaPipe maintainers have stated that the underlying models are Apache 2.0 licensed in the [upstream model licensing discussion](https://github.com/google-ai-edge/mediapipe-samples/issues/407). The file is pinned by SHA-256 in `frontend/scripts/prepare-mediapipe-assets.mjs` to detect unreviewed replacement.

This asset is used only for local face visibility and relative movement guidance. It does not determine physical distance, identity, health status, or clinical measurements. Camera frames and landmarks remain in the browser.
