import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("design showcase exercises both saved themes and returns from its liquid transition", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto("/dev/design-system");
  await expect(page.getByRole("heading", { name: /clinical futurism, in motion/i })).toBeVisible();

  await page.getByRole("button", { name: "Open accessible dialog" }).focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Accessible dialog" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  const toggle = page.getByTestId("theme-toggle");
  await toggle.click();
  await expect(page.getByTestId("liquid-theme-wash")).toBeVisible();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByTestId("liquid-theme-wash")).toBeHidden({ timeout: 2_000 });
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("dark");

  await toggle.click();
  await expect(page.locator("html")).not.toHaveClass(/dark/);
  await expect(page.getByTestId("liquid-theme-wash")).toBeHidden({ timeout: 2_000 });
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("light");
  expect(errors).toEqual([]);
});

test("tilt responds across all corners and springs back without changing the clinical surface", async ({ page }) => {
  await page.goto("/dev/design-system");
  const cards = page.locator(".showcase-tilt");
  await expect(cards).toHaveCount(4);
  const corners = [[0.08, 0.08, "positive", "negative"], [0.92, 0.08, "positive", "positive"], [0.08, 0.92, "negative", "negative"], [0.92, 0.92, "negative", "positive"]] as const;
  for (let index = 0; index < corners.length; index += 1) {
    const card = cards.nth(index);
    await card.scrollIntoViewIfNeeded();
    const box = await card.boundingBox();
    if (!box) throw new Error("Showcase card has no layout box");
    const [xFactor, yFactor, xDirection, yDirection] = corners[index]!;
    await page.mouse.move(box.x + box.width * xFactor, box.y + box.height * yFactor);
    const face = card.locator("[data-tilt-face]");
    await expect.poll(async () => Number(await face.getAttribute("data-tilt-x"))).not.toBe(0);
    const rotateX = Number(await face.getAttribute("data-tilt-x"));
    const rotateY = Number(await face.getAttribute("data-tilt-y"));
    expect(Math.sign(rotateX)).toBe(xDirection === "positive" ? 1 : -1);
    expect(Math.sign(rotateY)).toBe(yDirection === "positive" ? 1 : -1);
    expect(Math.abs(rotateX)).toBeLessThanOrEqual(8);
    expect(Math.abs(rotateY)).toBeLessThanOrEqual(8);
    await page.mouse.move(box.x - 30, box.y - 30);
    await expect(face).toHaveAttribute("data-tilt-x", "0");
    await expect(face).toHaveAttribute("data-tilt-y", "0");
  }
  const measurement = page.locator("[data-clinical-measurement]");
  await expect(measurement).toBeVisible();
  await expect(measurement.locator(".tilt-card-face")).toHaveCount(0);
  const keyboardCard = cards.first().locator("[data-tilt-face]");
  await page.getByRole("link", { name: "TOP LEFT demonstration card" }).focus();
  await expect(keyboardCard).toHaveAttribute("data-tilt-x", "0");
  await expect(keyboardCard).toHaveAttribute("data-tilt-y", "0");
});

test("reduced motion disables tilt and mobile layout stays within the viewport", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dev/design-system");
  const menu = page.getByRole("button", { name: "Navigation links" });
  await expect(menu).toBeVisible();
  await expect(menu).toHaveAttribute("aria-expanded", "false");
  await menu.click();
  await expect(menu).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("navigation", { name: "Mobile navigation" })).toBeVisible();
  const tilt = page.locator("[data-tilt-face]").first();
  await tilt.scrollIntoViewIfNeeded();
  const box = await tilt.boundingBox();
  if (!box) throw new Error("Showcase card has no layout box");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await expect(tilt).toHaveAttribute("data-tilt-x", "0");
  await expect(tilt).toHaveAttribute("data-tilt-y", "0");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.getByTestId("theme-toggle").click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await expect(page.getByTestId("liquid-theme-wash")).toHaveCount(0);
});

test("touch input keeps navigational cards flat", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  try {
    const page = await context.newPage();
    await page.goto("/dev/design-system");
    const card = page.locator(".showcase-tilt").first();
    await card.scrollIntoViewIfNeeded();
    const box = await card.boundingBox();
    if (!box) throw new Error("Showcase card has no layout box");
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(card.locator("[data-tilt-face]")).toHaveAttribute("data-tilt-x", "0");
    await expect(card.locator("[data-tilt-face]")).toHaveAttribute("data-tilt-y", "0");
  } finally {
    await context.close();
  }
});

test("particle hero selects a bounded WebGL budget or keeps its static fallback", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible({ timeout: 15_000 });
  const host = page.getByTestId("iris-particle-host");
  await expect.poll(async () => host.getAttribute("data-iris-renderer")).not.toBeNull();
  await expect.poll(async () => host.getAttribute("data-iris-renderer")).not.toBe("initializing");
  const renderer = await host.getAttribute("data-iris-renderer");
  if (renderer === "webgl") {
    const budget = Number(await host.getAttribute("data-iris-points"));
    expect(budget).toBeGreaterThan(0);
    expect(budget).toBeLessThanOrEqual(14500);
    await expect(host.locator("canvas")).toHaveCount(1);
    const frames = await page.evaluate(() => new Promise<number>((resolve) => {
      let count = 0;
      const start = performance.now();
      const sample = (now: number) => {
        count += 1;
        if (now - start >= 750) resolve(count);
        else requestAnimationFrame(sample);
      };
      requestAnimationFrame(sample);
    }));
    expect(frames).toBeGreaterThan(10);
  } else {
    await expect(page.locator(".iris-artwork-fallback")).toBeVisible();
  }
  expect(errors).toEqual([]);
});

test("design showcase has no serious or critical automated accessibility findings", async ({ page }) => {
  await page.goto("/dev/design-system");
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const serious = results.violations.filter((violation) => ["serious", "critical"].includes(violation.impact ?? ""));
  expect(serious, JSON.stringify(serious, null, 2)).toEqual([]);
});
