import { expect, test } from "@playwright/test";

test("live Insights browse, category filter, PostgreSQL search and pagination", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/insights");
  await expect(page.getByRole("heading", { name: "The reading room" })).toBeVisible();
  const principalResponse = await page.request.get("/api/backend/api/v1/auth/me");
  expect(principalResponse.ok()).toBeTruthy();
  expect(["anonymous", "guest"]).toContain((await principalResponse.json()).principal_type);
  await expect(page.locator(".category-strip button")).toHaveCount(9); // All + eight database categories
  await expect(page.locator(".insights-article-grid .reading-card")).toHaveCount(9);
  await page.screenshot({ path: "/private/tmp/iris-insights-desktop.png", fullPage: true });
  const response = await page.request.get("/api/backend/api/v1/insights/articles?page=1&page_size=9");
  expect(response.ok()).toBeTruthy();
  const firstPage = await response.json();
  expect(firstPage.total).toBe(16);
  expect(firstPage.pages).toBe(2);
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("Page 2 of 2")).toBeVisible();

  await page.getByRole("button", { name: /Myths vs facts/ }).click();
  await expect(page.getByRole("heading", { name: "Myths vs facts" })).toBeVisible();
  await expect(page.getByText("Myth: wearing glasses makes your eyes weaker")).toBeVisible();
  await page.getByRole("button", { name: "All topics" }).click();
  await page.getByRole("textbox", { name: "Search Insights" }).fill("carrots");
  await expect(page.getByRole("heading", { name: "Do carrots make eyesight sharper? A fact check" })).toBeVisible();
  await expect(page.locator(".insights-article-grid .reading-card")).toHaveCount(1);
});

test("live article detail, references, related links, reading controls and fallback", async ({ page }) => {
  const api = await page.request.get("/api/backend/api/v1/insights/articles/how-eyeglass-lenses-help-focus");
  expect(api.ok()).toBeTruthy();
  const article = await api.json();
  expect(article.sources.length).toBeGreaterThan(0);
  expect(article.related.length).toBeGreaterThan(0);
  await page.goto("/insights/how-eyeglass-lenses-help-focus");
  await expect(page.getByRole("heading", { name: article.title, level: 1 })).toBeVisible();
  await expect(page.getByText("Not medically reviewed")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Sources and further reading" })).toBeVisible();
  await expect(page.locator(".article-sources li")).toHaveCount(article.sources.length);
  await expect(page.getByRole("heading", { name: "Related guides" })).toBeVisible();
  await page.getByRole("button", { name: "Increase text size" }).click();
  expect(await page.locator(".insight-article").evaluate((el) => getComputedStyle(el).getPropertyValue("--reading-scale").trim())).toBe("1.1");
  const speechSupported = await page.evaluate(() => "speechSynthesis" in window);
  const listen = page.getByRole("button", { name: "Listen" });
  if (speechSupported) {
    await expect(listen).toBeEnabled();
    await listen.click();
    await expect(page.getByRole("button", { name: "Stop reading" })).toBeVisible();
    await page.getByRole("button", { name: "Stop reading" }).click();
  } else {
    await expect(listen).toBeDisabled();
  }
  const assist = await page.request.post("/api/backend/api/v1/insights/articles/how-eyeglass-lenses-help-focus/assistance", { data: { task: "article_simplification", locale: "en", accessibility_preferences: [] } });
  expect(assist.ok()).toBeTruthy();
  const fallback = await assist.json();
  expect(fallback.status).toBe("fallback");
  expect(fallback.source_references.length).toBeGreaterThan(0);
  await page.getByRole("button", { name: /Simplify this guide/ }).click();
  await expect(page.locator(".assistant-result")).toBeVisible();
  await expect(page.locator(".assistant-result a").first()).toHaveAttribute("href", article.sources[0].url);
});

test.describe("isolated Insights backend failure handling", () => {
  test.use({ serviceWorkers: "block" });
  test("insights stays within mobile viewport and uses the saved content snapshot when APIs fail", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/insights");
    await expect(page.getByRole("heading", { name: "Knowledge for every point of view." })).toBeVisible();
    await expect(page.locator(".insights-article-grid .reading-card").first()).toBeVisible({ timeout: 20_000 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.screenshot({ path: "/private/tmp/iris-insights-mobile.png", fullPage: true });
    await page.route("**/api/backend/api/v1/insights/**", (route) => route.abort("failed"));
    await page.reload();
    await expect(page.locator(".insights-article-grid .reading-card").first()).toBeVisible({ timeout: 15_000 });
    await expect(page.locator(".offline-notice")).toContainText(/Saved public content is in use/);
    await page.locator(".insights-article-grid .reading-card").first().click();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByText("Not medically reviewed").first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Sources and further reading" })).toBeVisible();
  });
});

test("insights theme controls and article cards give hover feedback without motion tricks", async ({ page }) => {
  await page.goto("/insights");
  const card = page.locator(".insights-article-grid .reading-card").first();
  await expect(card).toBeVisible({ timeout: 15_000 });
  await card.scrollIntoViewIfNeeded();
  const before = await card.evaluate((el) => getComputedStyle(el).borderColor);
  await card.hover();
  await expect.poll(() => card.evaluate((el) => getComputedStyle(el).borderColor)).not.toBe(before);
  await expect(card).toHaveAttribute("href", /\/insights\//);
  const theme = page.getByTestId("theme-toggle");
  if (await theme.count()) {
    await theme.click();
    await expect(page.locator("html")).toHaveClass(/dark/);
    // The theme wash ignores clicks while it is still animating.
    await expect(page.getByTestId("liquid-theme-wash")).toBeHidden({ timeout: 2_000 });
    await theme.click();
    await expect(page.locator("html")).not.toHaveClass(/dark/);
  }
});
