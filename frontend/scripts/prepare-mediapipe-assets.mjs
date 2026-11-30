import { createHash } from "node:crypto";
import { cp, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const packageRoot = resolve(root, "node_modules/@mediapipe/tasks-vision");
const packageJson = JSON.parse(await readFile(resolve(packageRoot, "package.json"), "utf8"));
if (packageJson.version !== "1.2.3" || packageJson.license !== "Apache-2.0") {
  throw new Error("MediaPipe runtime version or license differs from the reviewed asset source.");
}
const output = resolve(root, "frontend/public/mediapipe");
await mkdir(resolve(output, "wasm"), { recursive: true });
await mkdir(resolve(output, "models"), { recursive: true });
await cp(resolve(packageRoot, "wasm"), resolve(output, "wasm"), { recursive: true });
const model = resolve(output, "models/face_landmarker.task");
const bytes = await readFile(model);
const digest = createHash("sha256").update(bytes).digest("hex");
if (digest !== "64184e229b263107bc2b804c6625db1341ff2bb731874b0bcc2fe6544e0bc9ff") {
  throw new Error(`Face Landmarker model checksum mismatch: ${digest}`);
}
console.log(`Prepared MediaPipe Tasks Vision ${packageJson.version}, model sha256 ${digest}`);
