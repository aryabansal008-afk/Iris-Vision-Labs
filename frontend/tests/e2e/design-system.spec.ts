import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

// Development-only route: /dev/design-system (404 in production builds).

test("design system reference shows tokens, opens its dialog and keeps both themes", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto("/dev/design-system", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: /one system, every page/i })).toBeVisible();
  await expect(page.getByText("--navy")).toBeVisible();

  await page.getByRole("button", { name: "Open dialog" }).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Accessible dialog" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  const toggle = page.getByTestId("theme-toggle").first();
  await toggle.click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByTestId("liquid-theme-wash")).toBeHidden({ timeout: 2_000 });
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("dark");
  await toggle.click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("light");
  expect(errors).toEqual([]);
});

test("the measurement surface stays white and unthemed in dark mode", async ({ page }) => {
  await page.goto("/dev/design-system", { waitUntil: "networkidle" });
  await page.getByTestId("theme-toggle").first().click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  const measurement = page.locator("[data-clinical-measurement]");
  await expect(measurement).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(measurement).toHaveCSS("transform", "none");
});

test("mobile layout stays within the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/design-system", { waitUntil: "networkidle" });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("design system reference has no serious or critical automated accessibility findings", async ({ page }) => {
  await page.goto("/dev/design-system", { waitUntil: "networkidle" });
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const serious = results.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""));
  expect(serious, JSON.stringify(serious, null, 2)).toEqual([]);
});
