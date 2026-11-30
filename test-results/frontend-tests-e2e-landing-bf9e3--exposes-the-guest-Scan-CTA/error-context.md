# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: frontend/tests/e2e/landing.spec.ts >> landing layout fits desktop, tablet and mobile and exposes the guest Scan CTA
- Location: frontend/tests/e2e/landing.spec.ts:44:1

# Error details

```
Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
Call log:
  - navigating to "/", waiting until "load"

```

# Test source

```ts
  1  | import { expect, test } from "@playwright/test";
  2  | import AxeBuilder from "@axe-core/playwright";
  3  | 
  4  | test("landing renders the published FastAPI content contract and sources", async ({ page }) => {
  5  |   const errors: string[] = [];
  6  |   page.on("pageerror", (error) => errors.push(error.message));
  7  |   page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  8  |   const response = await page.request.get("/api/backend/api/v1/content/home");
  9  |   expect(response.status()).toBe(200);
  10 |   const content = await response.json();
  11 |   expect(content.content_version).toBeGreaterThanOrEqual(2);
  12 |   expect(content.landing.sections).toHaveLength(3);
  13 |   expect(content.landing.sections[0].statistic.source_url).toContain("who.int");
  14 |   expect(content.landing.articles.map((article: { source_url: string }) => article.source_url)).toHaveLength(3);
  15 | 
  16 |   await page.goto("/");
  17 |   await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(content.landing.hero.headline);
  18 |   await expect(page.getByText(content.landing.hero.status).first()).toBeVisible();
  19 |   await expect(page.getByRole("link", { name: content.landing.hero.primary }).first()).toHaveAttribute("href", content.landing.hero.primary_href);
  20 |   await expect(page.locator("#vision-context")).toContainText(content.landing.sections[0].statistic.value);
  21 |   await expect(page.locator(".insight-card")).toHaveCount(content.landing.articles.length);
  22 |   await expect(page.locator("#ecosystem .ecosystem-tile")).toHaveCount(6);
  23 |   expect(errors).toEqual([]);
  24 | });
  25 | 
  26 | test("landing theme toggle and motion fallbacks preserve the editorial layout", async ({ page }) => {
  27 |   await page.goto("/");
  28 |   await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  29 |   const theme = page.getByTestId("theme-toggle");
  30 |   await theme.click();
  31 |   await expect(page.locator("html")).toHaveClass(/dark/);
  32 |   await expect(page.getByTestId("liquid-theme-wash")).toBeHidden({ timeout: 2_000 });
  33 |   await theme.click();
  34 |   await expect(page.locator("html")).not.toHaveClass(/dark/);
  35 | 
  36 |   await page.emulateMedia({ reducedMotion: "reduce" });
  37 |   await page.reload();
  38 |   await expect(page.locator(".landing-hero")).toBeVisible();
  39 |   await expect(page.locator("[data-iris-renderer='static-reduced-motion']")).toBeVisible();
  40 |   const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  41 |   expect(axe.violations.filter((item) => ["serious", "critical"].includes(item.impact ?? ""))).toEqual([]);
  42 | });
  43 | 
  44 | test("landing layout fits desktop, tablet and mobile and exposes the guest Scan CTA", async ({ page }) => {
  45 |   for (const viewport of [{ width: 1440, height: 900 }, { width: 768, height: 1024 }, { width: 390, height: 844 }]) {
  46 |     await page.setViewportSize(viewport);
> 47 |     await page.goto("/");
     |                ^ Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
  48 |     await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  49 |     expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  50 |     await page.screenshot({ path: `test-results/phase07-${viewport.width}.png`, fullPage: true });
  51 |   }
  52 |   await page.getByRole("link", { name: /start a vision check/i }).last().click();
  53 |   await expect(page).toHaveURL(/\/scan/);
  54 | });
  55 | 
```