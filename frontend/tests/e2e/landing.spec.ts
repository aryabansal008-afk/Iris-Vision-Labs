import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("landing renders the published FastAPI content contract and sources", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  const response = await page.request.get("/api/backend/api/v1/content/home");
  expect(response.status()).toBe(200);
  const content = await response.json();
  expect(content.content_version).toBeGreaterThanOrEqual(2);
  expect(content.landing.sections).toHaveLength(3);
  expect(content.landing.sections[0].statistic.source_url).toContain("who.int");
  expect(content.landing.articles.map((article: { source_url: string }) => article.source_url)).toHaveLength(3);

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName(content.landing.hero.headline);
  await expect(page.getByText(content.landing.hero.status).first()).toBeVisible();
  await expect(page.getByRole("link", { name: content.landing.hero.primary }).first()).toHaveAttribute("href", content.landing.hero.primary_href);
  await expect(page.locator("#vision-context")).toContainText(content.landing.sections[0].statistic.value);
  await expect(page.locator(".insight-card")).toHaveCount(content.landing.articles.length);
  await expect(page.locator("#ecosystem .ecosystem-tile")).toHaveCount(6);
  await expect.poll(() => page.locator(".hero h1").evaluate((heading) => heading.scrollWidth <= heading.clientWidth)).toBe(true);
  // One primary action in the hero; the photograph is decorative-free and labelled.
  await expect(page.locator(".hero .btn-primary")).toHaveCount(1);
  await expect(page.locator(".hero-media img")).toHaveAttribute("alt", /lens/i);
  expect(errors).toEqual([]);
});

test("landing theme toggle and motion fallbacks preserve the editorial layout", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const theme = page.getByTestId("theme-toggle");
  await theme.click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByTestId("liquid-theme-wash")).toBeHidden({ timeout: 2_000 });
  await theme.click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(page.locator(".hero")).toBeVisible();
  await expect(page.locator(".hero-media img")).toBeVisible();
  await expect(page.locator("#vision-context [data-reveal]").first()).toHaveCSS("opacity", "1");
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(axe.violations.filter((item) => ["serious", "critical"].includes(item.impact ?? ""))).toEqual([]);
});

test.describe("saved public landing fallback", () => {
  test.use({ serviceWorkers: "block" });
  test("renders server-side (live or saved snapshot) without creating a guest", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("A clearer first step begins with you.");
    await expect(page.getByRole("link", { name: /start a vision check/i }).first()).toHaveAttribute("href", "/assess");
    const requests = await page.evaluate(() => performance.getEntriesByType("resource").map((entry) => entry.name));
    expect(requests.some((url) => url.includes("/api/backend/api/v1/auth/guest"))).toBe(false);
  });
});

test("landing layout fits desktop, tablet and mobile and exposes the guest Scan CTA", async ({ page }) => {
  for (const viewport of [{ width: 1440, height: 900 }, { width: 768, height: 1024 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: `test-results/phase07-${viewport.width}.png`, fullPage: true });
  }
  await page.getByRole("link", { name: /start a vision check/i }).last().click();
  await expect(page).toHaveURL(/\/assess/);
});
