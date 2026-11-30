# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: frontend/tests/e2e/insights-live.spec.ts >> insights stays within mobile viewport and shows the backend failure state
- Location: frontend/tests/e2e/insights-live.spec.ts:65:1

# Error details

```
Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
Call log:
  - navigating to "/insights", waiting until "load"

```

# Test source

```ts
  1   | import { expect, test } from "@playwright/test";
  2   | 
  3   | test("live Insights browse, category filter, PostgreSQL search and pagination", async ({ page }) => {
  4   |   await page.setViewportSize({ width: 1440, height: 1000 });
  5   |   await page.goto("/insights");
  6   |   await expect(page.getByRole("heading", { name: "The reading room" })).toBeVisible();
  7   |   await expect.poll(async () => {
  8   |     const currentGuest = await page.request.get("/api/backend/api/v1/auth/me");
  9   |     return currentGuest.ok() ? (await currentGuest.json()).principal_type : "unavailable";
  10  |   }, { timeout: 15_000 }).toBe("guest");
  11  |   await expect(page.locator(".category-strip button")).toHaveCount(9); // All + eight database categories
  12  |   await expect(page.locator(".insights-article-grid .reading-card")).toHaveCount(9);
  13  |   await page.screenshot({ path: "/private/tmp/iris-insights-desktop.png", fullPage: true });
  14  |   const response = await page.request.get("/api/backend/api/v1/insights/articles?page=1&page_size=9");
  15  |   expect(response.ok()).toBeTruthy();
  16  |   const firstPage = await response.json();
  17  |   expect(firstPage.total).toBe(16);
  18  |   expect(firstPage.pages).toBe(2);
  19  |   await expect(page.getByRole("button", { name: "Next", exact: true })).toBeVisible();
  20  |   await page.getByRole("button", { name: "Next", exact: true }).click();
  21  |   await expect(page.getByText("Page 2 of 2")).toBeVisible();
  22  | 
  23  |   await page.getByRole("button", { name: /Myths vs facts/ }).click();
  24  |   await expect(page.getByRole("heading", { name: "Myths vs facts" })).toBeVisible();
  25  |   await expect(page.getByText("Myth: wearing glasses makes your eyes weaker")).toBeVisible();
  26  |   await page.getByRole("button", { name: "All topics" }).click();
  27  |   await page.getByRole("textbox", { name: "Search Insights" }).fill("carrots");
  28  |   await expect(page.getByRole("heading", { name: "Do carrots make eyesight sharper? A fact check" })).toBeVisible();
  29  |   await expect(page.locator(".insights-article-grid .reading-card")).toHaveCount(1);
  30  | });
  31  | 
  32  | test("live article detail, references, related links, reading controls and fallback", async ({ page }) => {
  33  |   const api = await page.request.get("/api/backend/api/v1/insights/articles/how-eyeglass-lenses-help-focus");
  34  |   expect(api.ok()).toBeTruthy();
  35  |   const article = await api.json();
  36  |   expect(article.sources.length).toBeGreaterThan(0);
  37  |   expect(article.related.length).toBeGreaterThan(0);
  38  |   await page.goto("/insights/how-eyeglass-lenses-help-focus");
  39  |   await expect(page.getByRole("heading", { name: article.title, level: 1 })).toBeVisible();
  40  |   await expect(page.getByText("Not medically reviewed")).toBeVisible();
  41  |   await expect(page.getByRole("heading", { name: "Sources and further reading" })).toBeVisible();
  42  |   await expect(page.locator(".article-sources li")).toHaveCount(article.sources.length);
  43  |   await expect(page.getByRole("heading", { name: "Related guides" })).toBeVisible();
  44  |   await page.getByRole("button", { name: "Increase text size" }).click();
  45  |   expect(await page.locator(".insight-article").evaluate((el) => getComputedStyle(el).getPropertyValue("--reading-scale").trim())).toBe("1.1");
  46  |   const speechSupported = await page.evaluate(() => "speechSynthesis" in window);
  47  |   const listen = page.getByRole("button", { name: "Listen" });
  48  |   if (speechSupported) {
  49  |     await expect(listen).toBeEnabled();
  50  |     await listen.click();
  51  |     await expect(page.getByRole("button", { name: "Stop reading" })).toBeVisible();
  52  |     await page.getByRole("button", { name: "Stop reading" }).click();
  53  |   } else {
  54  |     await expect(listen).toBeDisabled();
  55  |   }
  56  |   const assist = await page.request.post("/api/backend/api/v1/insights/articles/how-eyeglass-lenses-help-focus/assistance", { data: { task: "article_simplification", locale: "en", accessibility_preferences: [] } });
  57  |   expect(assist.ok()).toBeTruthy();
  58  |   const fallback = await assist.json();
  59  |   expect(fallback.status).toBe("fallback");
  60  |   expect(fallback.source_references.length).toBeGreaterThan(0);
  61  |   await page.getByRole("button", { name: /Simplify this guide/ }).click();
  62  |   await expect(page.getByText(/AI explanations are temporarily unavailable/i)).toBeVisible();
  63  | });
  64  | 
  65  | test("insights stays within mobile viewport and shows the backend failure state", async ({ page }) => {
  66  |   await page.setViewportSize({ width: 390, height: 844 });
> 67  |   await page.goto("/insights");
      |              ^ Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
  68  |   await expect(page.getByRole("heading", { name: "Knowledge for every point of view." })).toBeVisible();
  69  |   await expect(page.locator(".insights-article-grid .reading-card").first()).toBeVisible({ timeout: 20_000 });
  70  |   expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  71  |   await page.screenshot({ path: "/private/tmp/iris-insights-mobile.png", fullPage: true });
  72  |   await page.route("**/api/backend/api/v1/insights/**", (route) => route.abort("failed"));
  73  |   await page.reload();
  74  |   await expect(page.locator(".insights-state[role=alert]")).toContainText(/temporarily unavailable|could not load articles/i);
  75  | });
  76  | 
  77  | test("insights theme controls and article cards preserve tilt interaction", async ({ page }) => {
  78  |   await page.goto("/insights");
  79  |   await expect(page.locator(".insights-article-grid .tilt-card-face").first()).toBeVisible({ timeout: 15_000 });
  80  |   const face = page.locator(".insights-article-grid .tilt-card-face").first();
  81  |   await face.scrollIntoViewIfNeeded();
  82  |   const box = await face.boundingBox();
  83  |   if (!box) throw new Error("Article card is not laid out");
  84  |   await page.mouse.move(box.x + box.width - 5, box.y + 5);
  85  |   await expect.poll(async () => Number(await face.getAttribute("data-tilt-y"))).toBeGreaterThan(0);
  86  |   await page.mouse.move(box.x + 5, box.y + 5);
  87  |   await expect.poll(async () => Number(await face.getAttribute("data-tilt-y"))).toBeLessThan(0);
  88  |   await page.mouse.move(box.x + 5, box.y + box.height - 5);
  89  |   await expect.poll(async () => Number(await face.getAttribute("data-tilt-x"))).toBeLessThan(0);
  90  |   await page.mouse.move(box.x + box.width - 5, box.y + box.height - 5);
  91  |   await expect.poll(async () => Number(await face.getAttribute("data-tilt-x"))).toBeLessThan(0);
  92  |   await expect.poll(async () => Number(await face.getAttribute("data-tilt-y"))).toBeGreaterThan(0);
  93  |   await page.mouse.move(1, 1);
  94  |   await expect(face).toHaveAttribute("data-tilt-x", "0");
  95  |   const theme = page.getByTestId("theme-toggle");
  96  |   if (await theme.count()) {
  97  |     await theme.click();
  98  |     await expect(page.locator("html")).toHaveClass(/dark/);
  99  |     await theme.click();
  100 |     await expect(page.locator("html")).not.toHaveClass(/dark/);
  101 |   }
  102 | });
  103 | 
```