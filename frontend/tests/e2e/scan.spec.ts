import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("Scan uses the backend-owned pilot guide and clearly limits its claims", async ({ page }) => {
  const protocol = page.waitForResponse((response) => response.url().includes("/api/v1/examinations/protocol"));
  await page.goto("/scan");
  expect((await protocol).status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("A calm first look");
  await expect(page.getByText(/not clinically validated/i).first()).toBeVisible();
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const serious = results.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""));
  expect(serious, JSON.stringify(serious, null, 2)).toEqual([]);
});

test("camera permission refusal is explained before calibration can continue", async ({ page }) => {
  page.on("response", async (response) => {
    if (response.status() >= 400 && response.url().includes("/api/backend/")) {
      console.log("Scan API response", response.status(), response.url(), await response.text());
    }
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: async () => { throw new DOMException("Permission denied", "NotAllowedError"); } },
    });
  });
  await page.goto("/scan");
  await page.getByRole("button", { name: /start examination/i }).click();
  await page.getByRole("button", { name: /understand and agree/i }).click();
  await page.getByRole("button", { name: /continue to calibration/i }).click();
  await page.getByRole("button", { name: /^continue$/i }).click();
  await page.getByRole("button", { name: /allow camera and check position/i }).click();
  await expect(page.getByTestId("scan-root").getByRole("alert")).toContainText(/camera access was not granted/i);
  await expect(page.getByRole("button", { name: /retry camera check/i })).toBeEnabled();
});

test("MediaPipe runtime and model are served as same-origin binary assets", async ({ page, request }) => {
  await page.goto("/scan");
  const origin = new URL(page.url()).origin;
  const wasmResponse = await request.get(`${origin}/mediapipe/wasm/vision_wasm_internal.wasm`);
  const modelResponse = await request.get(`${origin}/mediapipe/models/face_landmarker.task`);
  expect(wasmResponse.status()).toBe(200);
  expect(modelResponse.status()).toBe(200);
  expect(wasmResponse.headers()["content-type"]).toMatch(/application\/wasm|application\/octet-stream/);
  expect(modelResponse.headers()["content-type"]).toMatch(/application\/octet-stream|application\/x-tar|binary/);
  const wasm = await wasmResponse.body();
  const model = await modelResponse.body();
  expect([...wasm.subarray(0, 4)]).toEqual([0, 97, 115, 109]);
  expect(model.byteLength).toBeGreaterThan(3_000_000);
});

test("local camera initialization loads the self-hosted model with a non-face test fixture", async ({ page }) => {
  test.setTimeout(60_000);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: async () => {
          const canvas = document.createElement("canvas");
          canvas.width = 320;
          canvas.height = 240;
          const context = canvas.getContext("2d");
          if (context) { context.fillStyle = "#333"; context.fillRect(0, 0, 320, 240); }
          const stream = canvas.captureStream(10);
          (window as Window & { __irisTestStream?: MediaStream }).__irisTestStream = stream;
          return stream;
        },
      },
    });
  });
  const mediaPipeRequests: string[] = [];
  page.on("request", (request) => { if (/mediapipe|face_landmarker/i.test(request.url())) mediaPipeRequests.push(request.url()); });
  await page.goto("/scan");
  const start = page.getByRole("button", { name: /start examination/i });
  if (!(await start.isEnabled())) {
    const retryGuide = page.getByRole("button", { name: /retry loading guide/i });
    if (await retryGuide.isVisible()) await retryGuide.click();
    await expect(start).toBeEnabled({ timeout: 30_000 });
  }
  await start.click();
  await page.getByRole("button", { name: /understand and agree/i }).click();
  await page.getByRole("button", { name: /continue to calibration/i }).click();
  await page.getByRole("button", { name: /^continue$/i }).click();
  await page.getByRole("button", { name: /allow camera and check position/i }).click();
  await expect(page.getByText(/Loading local face-position model|Waiting for a single face in view/i)).toBeVisible({ timeout: 45_000 });
  expect(mediaPipeRequests.length).toBeGreaterThan(0);
  expect(mediaPipeRequests.every((url) => new URL(url).origin === new URL(page.url()).origin)).toBeTruthy();
  await expect(page.getByTestId("scan-root").getByRole("alert")).toHaveCount(0);
  await expect(page.getByText(/[1-9]\d* local samples/)).toBeVisible({ timeout: 10_000 });
  await page.getByRole("button", { name: "Back" }).click();
  await expect.poll(() => page.evaluate(() => (window as Window & { __irisTestStream?: MediaStream }).__irisTestStream?.getTracks().every((track) => track.readyState === "ended"))).toBe(true);
  // This generated blank stream verifies model/runtime initialization only.
  // It intentionally cannot and does not simulate a face or validate webcam accuracy.
});

test("phone layout identifies the laptop-only measurement limitation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, value: 5 });
    Object.defineProperty(screen, "width", { configurable: true, value: 390 });
  });
  await page.goto("/scan");
  await page.getByRole("button", { name: /start examination/i }).click();
  await page.getByRole("button", { name: /understand and agree/i }).click();
  await expect(page.getByTestId("scan-root").getByRole("alert")).toContainText(/laptop displays only/i);
  await expect(page.getByRole("button", { name: /continue to calibration/i })).toBeDisabled();
});
