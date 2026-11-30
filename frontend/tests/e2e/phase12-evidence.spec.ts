import { expect, test } from "@playwright/test";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const evidence = resolve(process.cwd(), "../docs/evidence/phase-12");
mkdirSync(evidence, { recursive: true });

function configuredSecret(name: string): string | undefined {
  const envValue = process.env[name];
  if (envValue) return envValue;
  const envFile = readFileSync(resolve(process.cwd(), "../.env"), "utf8");
  const line = envFile.split(/\r?\n/).find((value) => value.startsWith(`${name}=`));
  return line?.slice(name.length + 1).replace(/^['"]|['"]$/g, "");
}

test("capture actual public IRIS product screens and reversible theme transition", async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1440, height: 1000 });
  const liveContentResponse = await page.request.get("/api/backend/api/v1/content/home");
  expect(liveContentResponse.status()).toBe(200);
  const liveHome = await liveContentResponse.json();
  expect(liveHome.landing.intelligence.status).toBe("Adaption runtime connected");
  await page.goto("/");
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 20_000 });
  const particleHost = page.getByTestId("iris-particle-host");
  await particleHost.waitFor();
  await page.waitForFunction(() => document.querySelector('[data-testid="iris-particle-host"]')?.getAttribute("data-iris-renderer") === "webgl", null, { timeout: 8000 }).catch(() => {});
  const renderer = await particleHost.getAttribute("data-iris-renderer");
  if (renderer === "webgl") {
    await page.waitForTimeout(1800);
    await particleHost.screenshot({ path: resolve(evidence, "particle-hero-assembled.png") });
    await page.evaluate(() => window.scrollTo({ top: 320, behavior: "instant" }));
    await page.waitForTimeout(750);
    await particleHost.screenshot({ path: resolve(evidence, "particle-hero-scrolled.png") });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await page.waitForTimeout(750);
    await particleHost.screenshot({ path: resolve(evidence, "particle-hero-reconstructed.png") });
  } else {
    await particleHost.screenshot({ path: resolve(evidence, "particle-hero-static-fallback.png") });
    console.log(`GPU particle rendering unavailable in this browser; renderer=${renderer}`);
  }
  await expect(page.locator(".content-freshness-notice")).toHaveCount(0);
  await expect(page.locator("#intelligence")).toContainText("Adaption runtime connected");
  await page.screenshot({ path: resolve(evidence, "landing-light.png"), fullPage: true });
  await page.locator(".landing-hero").screenshot({ path: resolve(evidence, "particle-hero-light.png") });
  await page.locator("#ecosystem").screenshot({ path: resolve(evidence, "concluding-bento.png") });
  console.log(`Phase 12 captured hero renderer: ${renderer}`);

  const themeToggle = page.getByTestId("theme-toggle");
  await themeToggle.click();
  const wash = page.getByTestId("liquid-theme-wash");
  await expect(wash).toBeVisible({ timeout: 2000 });
  await page.waitForTimeout(430);
  await page.screenshot({ path: resolve(evidence, "liquid-transition-light-to-dark.png") });
  await expect(wash).toBeHidden({ timeout: 3000 });
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.screenshot({ path: resolve(evidence, "landing-dark.png"), fullPage: true });
  await themeToggle.click();
  await expect(wash).toBeVisible({ timeout: 2000 });
  await page.waitForTimeout(430);
  await page.screenshot({ path: resolve(evidence, "liquid-transition-dark-to-light.png") });
  await expect(wash).toBeHidden({ timeout: 3000 });
  await expect(page.locator("html")).not.toHaveClass(/dark/);

  await page.setViewportSize({ width: 768, height: 1024 });
  await page.screenshot({ path: resolve(evidence, "landing-tablet.png"), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: resolve(evidence, "landing-mobile.png"), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });

  await page.goto("/scan");
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await expect(page.getByRole("heading", { level: 1 })).toContainText("A calm first look", { timeout: 30000 });
  await page.screenshot({ path: resolve(evidence, "scan-clinic-entrance.png"), fullPage: true });
  await page.getByRole("button", { name: /start examination/i }).click();
  await expect(page.getByRole("heading", { name: "Before we begin" })).toBeVisible();
  await page.screenshot({ path: resolve(evidence, "scan-consent-before-choice.png"), fullPage: true });

  await page.goto("/insights");
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".insights-article-grid")).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: resolve(evidence, "insights.png"), fullPage: true });

  await page.goto("/login");
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await expect(page.getByLabel("Username")).toBeVisible();
  await page.screenshot({ path: resolve(evidence, "login.png"), fullPage: true });
});

test("capture the Neon-backed synthetic demo monitor and report", async ({ page }) => {
  test.setTimeout(120_000);
  const username = configuredSecret("DEMO_USERNAME");
  const passcode = configuredSecret("DEMO_PASSCODE");
  test.skip(!username || !passcode, "Demo account credentials are not configured in the backend environment.");
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/login");
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await page.getByLabel("Username").fill(username!);
  await page.getByLabel("Passcode").fill(passcode!);
  await page.getByRole("button", { name: /demo login|sign in/i }).click();
  await page.waitForURL("**/monitor");
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await expect(page.getByText("SYNTHETIC DEMO ARCHIVE")).toBeVisible({ timeout: 15_000 });
  await page.screenshot({ path: resolve(evidence, "monitor-dashboard.png"), fullPage: true });
  const firstReport = page.locator(".monitor-history a").first();
  await expect(firstReport).toBeVisible();
  await firstReport.click();
  await page.waitForURL(/\/reports\//);
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await expect(page.getByText("SYNTHETIC DEMONSTRATION RECORD.", { exact: true })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("No numeric result", { exact: true })).toHaveCount(2);
  await page.screenshot({ path: resolve(evidence, "screening-report-synthetic-no-result.png"), fullPage: true });
});
