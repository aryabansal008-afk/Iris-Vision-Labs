# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: frontend/tests/e2e/scan.spec.ts >> Scan uses the backend-owned pilot guide and clearly limits its claims
- Location: frontend/tests/e2e/scan.spec.ts:4:1

# Error details

```
Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
Call log:
  - navigating to "/scan", waiting until "load"

```

```
Error: page.waitForResponse: Test ended.
```

# Test source

```ts
  1  | import { expect, test } from "@playwright/test";
  2  | import AxeBuilder from "@axe-core/playwright";
  3  | 
  4  | test("Scan uses the backend-owned pilot guide and clearly limits its claims", async ({ page }) => {
> 5  |   const protocol = page.waitForResponse((response) => response.url().includes("/api/v1/examinations/protocol"));
     |                         ^ Error: page.waitForResponse: Test ended.
  6  |   await page.goto("/scan");
  7  |   expect((await protocol).status()).toBe(200);
  8  |   await expect(page.getByRole("heading", { level: 1 })).toContainText("A calm first look");
  9  |   await expect(page.getByText(/not clinically validated/i).first()).toBeVisible();
  10 |   const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  11 |   const serious = results.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""));
  12 |   expect(serious, JSON.stringify(serious, null, 2)).toEqual([]);
  13 | });
  14 | 
  15 | test("camera permission refusal is explained before calibration can continue", async ({ page }) => {
  16 |   page.on("response", async (response) => {
  17 |     if (response.status() >= 400 && response.url().includes("/api/backend/")) {
  18 |       console.log("Scan API response", response.status(), response.url(), await response.text());
  19 |     }
  20 |   });
  21 |   await page.addInitScript(() => {
  22 |     Object.defineProperty(navigator, "mediaDevices", {
  23 |       configurable: true,
  24 |       value: { getUserMedia: async () => { throw new DOMException("Permission denied", "NotAllowedError"); } },
  25 |     });
  26 |   });
  27 |   await page.goto("/scan");
  28 |   await page.getByRole("button", { name: /start examination/i }).click();
  29 |   await page.getByRole("button", { name: /understand and agree/i }).click();
  30 |   await page.getByRole("button", { name: /continue to calibration/i }).click();
  31 |   await page.getByRole("button", { name: /^continue$/i }).click();
  32 |   await page.getByRole("button", { name: /allow camera and check position/i }).click();
  33 |   await expect(page.getByTestId("scan-root").getByRole("alert")).toContainText(/camera access was not granted/i);
  34 |   await expect(page.getByRole("button", { name: /allow camera and check position/i })).toBeEnabled();
  35 | });
  36 | 
  37 | test("phone layout identifies the laptop-only measurement limitation", async ({ page }) => {
  38 |   await page.setViewportSize({ width: 390, height: 844 });
  39 |   await page.addInitScript(() => {
  40 |     Object.defineProperty(navigator, "maxTouchPoints", { configurable: true, value: 5 });
  41 |     Object.defineProperty(screen, "width", { configurable: true, value: 390 });
  42 |   });
  43 |   await page.goto("/scan");
  44 |   await page.getByRole("button", { name: /start examination/i }).click();
  45 |   await page.getByRole("button", { name: /understand and agree/i }).click();
  46 |   await expect(page.getByTestId("scan-root").getByRole("alert")).toContainText(/laptop displays only/i);
  47 |   await expect(page.getByRole("button", { name: /continue to calibration/i })).toBeDisabled();
  48 | });
  49 | 
```