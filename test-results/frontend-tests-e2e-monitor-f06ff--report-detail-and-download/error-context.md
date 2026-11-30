# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: frontend/tests/e2e/monitor-live.spec.ts >> live demo Monitor, synthetic report detail, and download
- Location: frontend/tests/e2e/monitor-live.spec.ts:4:1

# Error details

```
Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
Call log:
  - navigating to "/login", waiting until "load"

```

# Test source

```ts
  1  | import { expect, test } from "@playwright/test";
  2  | import AxeBuilder from "@axe-core/playwright";
  3  | 
  4  | test("live demo Monitor, synthetic report detail, and download", async ({ page }) => {
  5  |   test.setTimeout(60_000);
  6  |   const username = process.env.DEMO_USERNAME;
  7  |   const passcode = process.env.DEMO_PASSCODE;
  8  |   test.skip(!username || !passcode, "Set backend demo credentials in the test environment.");
  9  | 
  10 |   await page.setViewportSize({ width: 1440, height: 1000 });
> 11 |   await page.goto("/login");
     |              ^ Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
  12 |   await page.getByLabel("Username").fill(username!);
  13 |   await page.getByLabel("Passcode").fill(passcode!);
  14 |   await page.getByRole("button", { name: "Sign in" }).click();
  15 |   await page.waitForURL("**/monitor");
  16 |   await expect(page.getByText("SYNTHETIC DEMO ARCHIVE")).toBeVisible();
  17 |   await expect(page.getByRole("heading", { name: "Past examples" })).toBeVisible();
  18 |   await expect(page.getByText("No visual-performance trend is available")).toBeVisible();
  19 |   await expect(page.getByText("no invented eye measurements")).toBeVisible();
  20 |   const monitorA11y = await new AxeBuilder({ page })
  21 |     .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
  22 |     .analyze();
  23 |   expect(monitorA11y.violations.map((item) => `${item.id}: ${item.help}`)).toEqual([]);
  24 |   const theme = page.getByTestId("theme-toggle");
  25 |   await theme.click();
  26 |   await expect(page.locator("html")).toHaveClass(/dark/, { timeout: 5000 });
  27 |   await theme.click();
  28 |   await expect(page.locator("html")).not.toHaveClass(/dark/, { timeout: 5000 });
  29 |   await page.screenshot({ path: "/private/tmp/iris-monitor-desktop.png", fullPage: true });
  30 |   const card = page.locator(".monitor-history .tilt-card-face").first();
  31 |   await card.scrollIntoViewIfNeeded();
  32 |   const cardBox = await card.boundingBox();
  33 |   if (!cardBox) throw new Error("Monitor history card is not laid out");
  34 |   await page.mouse.move(cardBox.x + cardBox.width - 4, cardBox.y + 4);
  35 |   await expect.poll(async () => Number(await card.getAttribute("data-tilt-y"))).toBeGreaterThan(0);
  36 | 
  37 |   await page.setViewportSize({ width: 390, height: 844 });
  38 |   await page.reload();
  39 |   await expect(page.getByRole("heading", { name: "Past examples" })).toBeVisible();
  40 |   expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  41 |   await page.screenshot({ path: "/private/tmp/iris-monitor-mobile.png", fullPage: true });
  42 |   await page.setViewportSize({ width: 1440, height: 1000 });
  43 |   await page.reload();
  44 | 
  45 |   const firstReport = page.locator(".monitor-history a").first();
  46 |   await expect(firstReport).toBeVisible();
  47 |   await firstReport.click();
  48 |   await page.waitForURL(/\/reports\//);
  49 |   await expect(page.getByText("SYNTHETIC DEMONSTRATION RECORD.")).toBeVisible();
  50 |   await expect(page.getByText("No numeric result", { exact: true })).toHaveCount(2);
  51 |   await expect(page.getByText(/This pilot has not been clinically validated/i)).toBeVisible();
  52 |   await expect(page.getByText(/Do not use this report to select or change glasses/i)).toBeVisible();
  53 |   const reportA11y = await new AxeBuilder({ page })
  54 |     .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
  55 |     .analyze();
  56 |   expect(reportA11y.violations.map((item) => `${item.id}: ${item.help}`)).toEqual([]);
  57 |   await page.route("**/api/backend/api/v1/intelligence/report-explanation", (route) => route.abort("failed"));
  58 |   const assistanceRequest = page.waitForRequest((request) =>
  59 |     request.url().includes("/api/backend/api/v1/intelligence/report-explanation") && request.method() === "POST",
  60 |   );
  61 |   await page.getByRole("button", { name: "Why was my result inconclusive?" }).click();
  62 |   await assistanceRequest;
  63 |   const explanation = page.locator(".report-explanation p");
  64 |   await expect(explanation).toBeVisible({ timeout: 20_000 });
  65 |   await expect(explanation).toContainText(/Plain-language assistance is unavailable/i);
  66 |   await expect(page.getByRole("heading", { name: "No numeric result", exact: true })).toHaveCount(2);
  67 | 
  68 |   const reportId = new URL(page.url()).pathname.split("/").at(-1)!;
  69 |   const downloadResponse = await page.request.get(`/api/backend/api/v1/reports/${reportId}/download`);
  70 |   expect(downloadResponse.status()).toBe(200);
  71 |   expect(downloadResponse.headers()["content-disposition"]).toContain("attachment;");
  72 |   expect(await downloadResponse.text()).toContain("SYNTHETIC DEMONSTRATION RECORD");
  73 |   await page.screenshot({ path: "/private/tmp/iris-monitor-report-desktop.png", fullPage: true });
  74 | 
  75 |   await page.setViewportSize({ width: 390, height: 844 });
  76 |   await page.reload();
  77 |   await expect(page.getByRole("heading", { name: "IRIS synthetic demonstration record" })).toBeVisible();
  78 |   expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  79 |   await page.screenshot({ path: "/private/tmp/iris-monitor-report-mobile.png", fullPage: true });
  80 | });
  81 | 
```