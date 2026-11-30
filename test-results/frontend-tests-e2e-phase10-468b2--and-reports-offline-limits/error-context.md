# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: frontend/tests/e2e/phase10-offline.spec.ts >> PWA caches only public content and reports offline limits
- Location: frontend/tests/e2e/phase10-offline.spec.ts:4:1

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
  4  | test("PWA caches only public content and reports offline limits", async ({ page, context }) => {
> 5  |   await page.goto("/");
     |              ^ Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
  6  |   await expect(page.getByRole("heading", { name: /vision/i }).first()).toBeVisible();
  7  |   await page.waitForFunction(() => "serviceWorker" in navigator && !!navigator.serviceWorker.controller, null, { timeout: 15_000 }).catch(async () => {
  8  |     await page.reload();
  9  |     await page.waitForFunction(() => "serviceWorker" in navigator && !!navigator.serviceWorker.controller, null, { timeout: 15_000 });
  10 |   });
  11 |   const homeStatus = await page.evaluate(async () => (await fetch("/api/backend/api/v1/content/home", { headers: { Accept: "application/json" } })).status);
  12 |   expect(homeStatus).toBe(200);
  13 |   const beforeOffline = await page.evaluate(async () => ({
  14 |     registration: !!(await navigator.serviceWorker.getRegistration()),
  15 |     controlled: !!navigator.serviceWorker.controller,
  16 |     authCached: !!(await caches.match("/api/backend/api/v1/auth/me")),
  17 |     protocolCached: !!(await caches.match("/api/backend/api/v1/examinations/protocol")),
  18 |     searchCached: !!(await caches.match("/api/backend/api/v1/insights/search?q=vision")),
  19 |     homeCachedAt: (await caches.match("/api/backend/api/v1/content/home"))?.headers.get("X-IRIS-Cached-At") ?? null,
  20 |   }));
  21 |   expect(beforeOffline.registration).toBe(true);
  22 |   expect(beforeOffline.controlled).toBe(true);
  23 |   expect(beforeOffline.authCached).toBe(false);
  24 |   expect(beforeOffline.protocolCached).toBe(false);
  25 |   expect(beforeOffline.searchCached).toBe(false);
  26 |   expect(beforeOffline.homeCachedAt).not.toBeNull();
  27 |   const accessibility = page.locator(".accessibility-toolbar summary");
  28 |   await accessibility.focus();
  29 |   await page.keyboard.press("Enter");
  30 |   await page.getByRole("button", { name: "Larger text" }).click();
  31 |   await page.getByRole("button", { name: "High contrast" }).click();
  32 |   expect(await page.locator("html").evaluate((node) => node.classList.contains("iris-text-large"))).toBe(true);
  33 |   expect(await page.locator("html").evaluate((node) => node.classList.contains("iris-high-contrast"))).toBe(true);
  34 | 
  35 |   await page.evaluate(async () => {
  36 |     await fetch("/api/backend/api/v1/examinations/protocol");
  37 |     await fetch("/api/backend/api/v1/insights/search?q=vision");
  38 |   });
  39 |   await page.waitForFunction(async () => !!(await caches.match("/api/backend/api/v1/examinations/protocol")));
  40 |   expect(await page.evaluate(async () => !!(await caches.match("/api/backend/api/v1/insights/search?q=vision")))).toBe(false);
  41 |   await context.setOffline(true);
  42 |   const cachedStatus = await page.evaluate(async () => (await fetch("/api/backend/api/v1/content/home")).status);
  43 |   expect(cachedStatus).toBe(200);
  44 |   await page.goto("/offline.html");
  45 |   await expect(page.getByRole("heading", { name: /carefully, even offline/i })).toBeVisible();
  46 |   await expect(page.getByText(/no offline result will be created/i)).toBeVisible();
  47 |   const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  48 |   expect(axe.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""))).toEqual([]);
  49 | });
  50 | 
```