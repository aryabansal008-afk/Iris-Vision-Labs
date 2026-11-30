import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("PWA caches only public content and reports offline limits", async ({ page, context }) => {
  await page.goto("/");
  await expect(page.locator(".landing-hero h1")).toBeVisible({ timeout: 20_000 });
  await page.waitForFunction(() => "serviceWorker" in navigator && !!navigator.serviceWorker.controller, null, { timeout: 15_000 }).catch(async () => {
    await page.reload();
    await page.waitForFunction(() => "serviceWorker" in navigator && !!navigator.serviceWorker.controller, null, { timeout: 15_000 });
  });
  const homeStatus = await page.evaluate(async () => (await fetch("/api/backend/api/v1/content/home", { headers: { Accept: "application/json" } })).status);
  expect(homeStatus).toBe(200);
  const beforeOffline = await page.evaluate(async () => ({
    registration: !!(await navigator.serviceWorker.getRegistration()),
    controlled: !!navigator.serviceWorker.controller,
    authCached: !!(await caches.match("/api/backend/api/v1/auth/me")),
    protocolCached: !!(await caches.match("/api/backend/api/v1/examinations/protocol")),
    searchCached: !!(await caches.match("/api/backend/api/v1/insights/search?q=vision")),
    homeCachedAt: (await caches.match("/api/backend/api/v1/content/home"))?.headers.get("X-IRIS-Cached-At") ?? null,
  }));
  expect(beforeOffline.registration).toBe(true);
  expect(beforeOffline.controlled).toBe(true);
  expect(beforeOffline.authCached).toBe(false);
  expect(beforeOffline.protocolCached).toBe(false);
  expect(beforeOffline.searchCached).toBe(false);
  expect(beforeOffline.homeCachedAt).not.toBeNull();
  const accessibility = page.locator(".accessibility-toolbar summary");
  await accessibility.focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Larger text" }).click();
  await page.getByRole("button", { name: "High contrast" }).click();
  expect(await page.locator("html").evaluate((node) => node.classList.contains("iris-text-large"))).toBe(true);
  expect(await page.locator("html").evaluate((node) => node.classList.contains("iris-high-contrast"))).toBe(true);

  await page.evaluate(async () => {
    await fetch("/api/backend/api/v1/examinations/protocol");
    await fetch("/api/backend/api/v1/insights/search?q=vision");
  });
  await page.waitForFunction(async () => !!(await caches.match("/api/backend/api/v1/examinations/protocol")));
  expect(await page.evaluate(async () => !!(await caches.match("/api/backend/api/v1/insights/search?q=vision")))).toBe(false);
  await context.setOffline(true);
  const cachedStatus = await page.evaluate(async () => (await fetch("/api/backend/api/v1/content/home")).status);
  expect(cachedStatus).toBe(200);
  const snapshotFallback = await page.evaluate(async () => {
    await caches.delete("iris-public-content-v2");
    const paths = [
      "/api/backend/api/v1/content/home",
      "/api/backend/api/v1/insights/categories",
      "/api/backend/api/v1/insights/articles?page=1&page_size=9",
      "/api/backend/api/v1/insights/search?q=carrots&page=1&page_size=9",
      "/api/backend/api/v1/insights/articles/carrots-and-vision-fact-check",
    ];
    const responses = await Promise.all(paths.map((path) => fetch(path)));
    const list = await responses[2].json();
    const search = await responses[3].json();
    const detail = await responses[4].json();
    return {
      statuses: responses.map((response) => response.status),
      snapshotHeaders: responses.slice(0, 5).map((response) => response.headers.get("X-IRIS-Offline-Snapshot")),
      articleCount: list.items.length,
      searchTitle: search.items[0]?.title,
      detailHasSources: detail.sources.length > 0,
      medicalStatus: detail.medical_review_status,
    };
  });
  expect(snapshotFallback.statuses).toEqual([200, 200, 200, 200, 200]);
  expect(snapshotFallback.snapshotHeaders).toEqual(Array(5).fill("true"));
  expect(snapshotFallback.articleCount).toBeGreaterThan(0);
  expect(snapshotFallback.searchTitle).toContain("carrots");
  expect(snapshotFallback.detailHasSources).toBe(true);
  expect(snapshotFallback.medicalStatus).toBe("not_medically_reviewed");
  await page.goto("/offline.html");
  await expect(page.getByRole("heading", { name: /carefully, even offline/i })).toBeVisible();
  await expect(page.getByText(/no offline result will be created/i)).toBeVisible();
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(axe.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""))).toEqual([]);
});
