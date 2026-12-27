import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("homepage renders backend-owned content and confirms API connectivity", async ({ page }) => {
  const contentResponse = await page.request.get("/api/backend/api/v1/content/home");
  expect(contentResponse.status()).toBe(200);
  const content = await contentResponse.json();
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(content.landing.hero.headline);
  await expect(page.locator(".landing-page")).toBeVisible();
  await expect(page.locator("#references")).toBeVisible();
});

test("public browsing stays anonymous and Scan creates a guest session only on Begin", async ({ page }) => {
  await page.goto("/");
  const anonymous = await page.evaluate(async () => (await (await fetch("/api/backend/api/v1/auth/me")).json()).principal_type);
  expect(anonymous).toBe("anonymous");
  expect(await page.context().cookies()).toEqual([]);

  // Opening Scan shows the intro without creating anything; the guest session starts on Begin.
  const guestCalls: string[] = [];
  page.on("request", (request) => { if (request.url().includes("/api/backend/api/v1/auth/guest")) guestCalls.push(request.url()); });
  await page.goto("/assess");
  await expect(page.getByRole("button", { name: /^begin$/i })).toBeVisible();
  expect(guestCalls).toEqual([]);
  expect(await page.context().cookies()).toEqual([]);
  const guestResponse = page.waitForResponse((response) => response.url().includes("/api/backend/api/v1/auth/guest"));
  await page.getByRole("button", { name: /^begin$/i }).click();
  expect((await guestResponse).status()).toBe(200);
  await expect(page.getByRole("button", { name: /understand and agree/i })).toBeVisible();
  const cancelResponse = page.waitForResponse((response) => response.url().includes("/api/backend/api/v1/assessments/") && response.url().endsWith("/cancel"));
  await page.getByRole("button", { name: /^exit$/i }).click();
  await page.getByRole("button", { name: /leave and cancel/i }).click();
  expect((await cancelResponse).status()).toBe(200);
  await expect(page).toHaveURL(/\/dashboard/);

  const cookies = await page.context().cookies();
  const session = cookies.find((cookie) => cookie.name === "iris_session");
  const csrf = cookies.find((cookie) => cookie.name === "iris_csrf");
  expect(session?.httpOnly).toBe(true);
  expect(session?.sameSite).toBe("Strict");
  expect(csrf?.httpOnly).toBe(false);

  const principal = await page.evaluate(async () => {
    const response = await fetch("/api/backend/api/v1/auth/me", { credentials: "same-origin" });
    return response.json();
  });
  expect(principal.principal_type).toBe("guest");
  expect(principal.guest_session_id).toBeTruthy();
});

test("landing shell has no serious or critical automated accessibility findings", async ({ page }) => {
  await page.goto("/");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const serious = results.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""));
  expect(serious, JSON.stringify(serious, null, 2)).toEqual([]);
});
