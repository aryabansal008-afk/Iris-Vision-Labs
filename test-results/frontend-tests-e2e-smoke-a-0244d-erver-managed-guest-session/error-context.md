# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: frontend/tests/e2e/smoke.spec.ts >> a new browser visitor receives an isolated server-managed guest session
- Location: frontend/tests/e2e/smoke.spec.ts:14:1

# Error details

```
Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL
Call log:
  - navigating to "/", waiting until "load"

```

```
Error: page.waitForResponse: Test ended.
```

# Test source

```ts
  1  | import { expect, test } from "@playwright/test";
  2  | import AxeBuilder from "@axe-core/playwright";
  3  | 
  4  | test("homepage renders backend-owned content and confirms API connectivity", async ({ page }) => {
  5  |   const contentResponse = await page.request.get("/api/backend/api/v1/content/home");
  6  |   expect(contentResponse.status()).toBe(200);
  7  |   const content = await contentResponse.json();
  8  |   await page.goto("/");
  9  |   await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(content.landing.hero.headline);
  10 |   await expect(page.locator(".landing-page")).toBeVisible();
  11 |   await expect(page.locator("#references")).toBeVisible();
  12 | });
  13 | 
  14 | test("a new browser visitor receives an isolated server-managed guest session", async ({ page }) => {
> 15 |   const guestResponse = page.waitForResponse((response) =>
     |                              ^ Error: page.waitForResponse: Test ended.
  16 |     response.url().includes("/api/backend/api/v1/auth/guest"),
  17 |   );
  18 |   await page.goto("/");
  19 |   expect((await guestResponse).status()).toBe(200);
  20 | 
  21 |   const cookies = await page.context().cookies();
  22 |   const session = cookies.find((cookie) => cookie.name === "iris_session");
  23 |   const csrf = cookies.find((cookie) => cookie.name === "iris_csrf");
  24 |   expect(session?.httpOnly).toBe(true);
  25 |   expect(session?.sameSite).toBe("Strict");
  26 |   expect(csrf?.httpOnly).toBe(false);
  27 | 
  28 |   const principal = await page.evaluate(async () => {
  29 |     const response = await fetch("/api/backend/api/v1/auth/me", { credentials: "same-origin" });
  30 |     return response.json();
  31 |   });
  32 |   expect(principal.principal_type).toBe("guest");
  33 |   expect(principal.guest_session_id).toBeTruthy();
  34 | });
  35 | 
  36 | test("landing shell has no serious or critical automated accessibility findings", async ({ page }) => {
  37 |   await page.goto("/");
  38 |   const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  39 |   const serious = results.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""));
  40 |   expect(serious, JSON.stringify(serious, null, 2)).toEqual([]);
  41 | });
  42 | 
```