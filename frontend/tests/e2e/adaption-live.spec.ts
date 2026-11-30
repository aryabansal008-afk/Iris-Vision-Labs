import { expect, test } from "@playwright/test";

// This opt-in check calls the real Adaption service through FastAPI. It stays
// out of routine local/CI runs unless the development API is explicitly enabled.
test.skip(process.env.IRIS_ADAPTION_LIVE_E2E !== "1", "Set IRIS_ADAPTION_LIVE_E2E=1 to exercise the authorized live Adaption runtime.");

test("Scan displays a real Adaption calibration explanation from backend state", async ({ page }) => {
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

  const responsePromise = page.waitForResponse((response) =>
    response.url().includes("/api/v1/intelligence/calibration-assistance"),
  );
  await page.getByRole("button", { name: /explain this calibration message/i }).click();
  const response = await responsePromise;
  expect(response.status()).toBe(200);
  const assistance = await response.json();
  expect(assistance.status).toBe("available");
  expect(assistance.model_id).toBe("deepseek-v4-flash");
  expect(assistance.source_ids).toEqual([]);
  await expect(page.getByRole("status").filter({ hasText: assistance.message })).toBeVisible();
  await page.screenshot({ path: "../docs/evidence/phase-08.5/adaption-assistance.png", fullPage: true });
});
