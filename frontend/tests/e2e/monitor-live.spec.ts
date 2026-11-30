import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("live demo Monitor, synthetic report detail, and download", async ({ page }) => {
  test.setTimeout(60_000);
  const username = process.env.DEMO_USERNAME;
  const passcode = process.env.DEMO_PASSCODE;
  test.skip(!username || !passcode, "Set backend demo credentials in the test environment.");

  await page.setViewportSize({ width: 1440, height: 1000 });
  const monitorStatuses: Record<string, number> = {};
  const initiallyFailedPaths = new Set<string>();
  page.on("response", (response) => {
    const pathname = new URL(response.url()).pathname;
    if (/\/api\/backend\/api\/v1\/(auth\/me|monitor\/(history|trends|preferences))$/.test(pathname)) {
      monitorStatuses[pathname] = response.status();
    }
  });
  await page.route("**/api/backend/api/v1/monitor/**", async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (!initiallyFailedPaths.has(pathname)) {
      initiallyFailedPaths.add(pathname);
      await route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: { code: "TEMPORARY_FAILURE", message: "Temporary test interruption", request_id: "playwright" } }) });
      return;
    }
    await route.continue();
  });
  await page.goto("/login");
  await page.getByLabel("Username").fill(username!);
  await page.getByLabel("Passcode").fill(passcode!);
  const loginRequest = page.waitForResponse((response) => response.url().includes("/api/backend/api/v1/auth/login"));
  await page.getByRole("button", { name: "Sign in" }).click();
  const loginResponse = await loginRequest;
  if (!loginResponse.ok()) {
    const error = await loginResponse.json().catch(() => null);
    throw new Error(`Demo login returned ${loginResponse.status()} (${error?.error?.code ?? "unknown"}): ${error?.error?.message ?? "No error detail"}`);
  }
  await page.waitForURL("**/monitor");
  await expect(page.getByRole("heading", { name: "Monitor is unavailable" })).toBeVisible();
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByText("SYNTHETIC DEMO ARCHIVE")).toBeVisible();
  await expect.poll(() => Object.keys(monitorStatuses).length).toBe(4);
  expect(Object.values(monitorStatuses)).toEqual([200, 200, 200, 200]);
  await expect(page.getByRole("heading", { name: "Past examples" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("No visual-performance trend is available")).toBeVisible();
  await expect(page.getByText("no invented eye measurements")).toBeVisible();
  const monitorA11y = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(monitorA11y.violations.map((item) => `${item.id}: ${item.help}`)).toEqual([]);
  const theme = page.getByTestId("theme-toggle");
  await theme.click();
  await expect(page.locator("html")).toHaveClass(/dark/, { timeout: 5000 });
  await theme.click();
  await expect(page.locator("html")).not.toHaveClass(/dark/, { timeout: 5000 });
  await page.screenshot({ path: "/private/tmp/iris-monitor-desktop.png", fullPage: true });
  const card = page.locator(".monitor-history .tilt-card-face").first();
  await card.scrollIntoViewIfNeeded();
  const cardBox = await card.boundingBox();
  if (!cardBox) throw new Error("Monitor history card is not laid out");
  await page.mouse.move(cardBox.x + cardBox.width - 4, cardBox.y + 4);
  await expect.poll(async () => Number(await card.getAttribute("data-tilt-y"))).toBeGreaterThan(0);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByRole("heading", { name: "Past examples" })).toBeVisible({ timeout: 20_000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: "/private/tmp/iris-monitor-mobile.png", fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.reload();

  const firstReport = page.locator(".monitor-history a").first();
  await expect(firstReport).toBeVisible({ timeout: 20_000 });
  await firstReport.click();
  await page.waitForURL(/\/reports\//);
  await expect(page.getByText("SYNTHETIC DEMONSTRATION RECORD.")).toBeVisible();
  await expect(page.getByText("No numeric result", { exact: true })).toHaveCount(2);
  await expect(page.getByText(/This pilot has not been clinically validated/i)).toBeVisible();
  await expect(page.getByText(/Do not use this report to select or change glasses/i)).toBeVisible();
  const reportA11y = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(reportA11y.violations.map((item) => `${item.id}: ${item.help}`)).toEqual([]);
  await page.route("**/api/backend/api/v1/intelligence/report-explanation", (route) => route.abort("failed"));
  const assistanceRequest = page.waitForRequest((request) =>
    request.url().includes("/api/backend/api/v1/intelligence/report-explanation") && request.method() === "POST",
  );
  await page.getByRole("button", { name: "Why was my result inconclusive?" }).click();
  await assistanceRequest;
  const explanation = page.locator(".report-explanation p");
  await expect(explanation).toBeVisible({ timeout: 20_000 });
  await expect(explanation).toContainText(/Plain-language assistance is unavailable/i);
  await expect(page.getByRole("heading", { name: "No numeric result", exact: true })).toHaveCount(2);

  const reportId = new URL(page.url()).pathname.split("/").at(-1)!;
  const downloadResponse = await page.request.get(`/api/backend/api/v1/reports/${reportId}/download`);
  expect(downloadResponse.status()).toBe(200);
  expect(downloadResponse.headers()["content-disposition"]).toContain("attachment;");
  expect(await downloadResponse.text()).toContain("SYNTHETIC DEMONSTRATION RECORD");
  await page.screenshot({ path: "/private/tmp/iris-monitor-report-desktop.png", fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await expect(page.getByRole("heading", { name: "IRIS synthetic demonstration record" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.screenshot({ path: "/private/tmp/iris-monitor-report-mobile.png", fullPage: true });
});
