import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

/**
 * Full product journey against a live backend: register → guided assessment (four
 * modules, camera declined) → scored result → history → sign out → sign in → recover.
 * Answers are read from the rendered stimulus; colour plates are answered blindly,
 * which must produce an "invalid controls" outcome rather than a fabricated score.
 */


async function orientation(page: Page): Promise<string | null> {
  // One atomic read, without auto-waiting: between trials the stimulus is swapped.
  // During the inter-stimulus blank the previous letter is still in the DOM, hidden.
  // Wait it out instead of spending a loop step on it.
  await page.locator('[data-testid="stimulus"][data-blank]').waitFor({ state: "detached", timeout: 2000 }).catch(() => undefined);
  const svg = page.locator('[data-testid="stimulus"] svg').first();
  const read = await svg
    .evaluate((el) => [el.getAttribute("data-orientation"), el.querySelector("g")?.getAttribute("transform") ?? ""], undefined, { timeout: 1500 })
    .catch(() => null);
  if (!read || read[0] === null) return null;
  const [declared, transform] = read as [string, string];
  const drawn = /rotate\((\d+)/.exec(transform)?.[1] ?? "0";
  // The E path opens to the right at 0 degrees; SVG rotation is clockwise.
  expect({ right: "0", down: "90", left: "180", up: "270" }[declared], `E drawn for ${declared}`).toBe(drawn);
  return declared;
}

async function setupSession(page: Page, username: string) {
  await page.goto("/register");
  await page.fill("#username", username);
  await page.fill("#display_name", "Journey Tester");
  await page.fill("#password", "correct-horse-battery");
  await page.fill("#confirm", "correct-horse-battery");
  await page.click("button[type=submit]");
  const code = await page.getByTestId("recovery-code").innerText();
  expect(code).toMatch(/^[A-F0-9]{4}(-[A-F0-9]{4}){3}$/);
  await page.locator("label.check input").check();
  await page.getByRole("button", { name: /continue to my dashboard/i }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(`Hello, ${username}`);
  return code;
}

async function runAssessment(page: Page) {
  await page.goto("/assess");
  // Everything the browser can do without a webcam: both acuity charts, contrast,
  // colour, astigmatism and the Amsler grid. The photo checks need a real camera.
  for (const title of ["Eye alignment photo", "Pupil reflex photo"]) {
    const box = page.locator("li", { hasText: title }).locator("input[type=checkbox]");
    if (await box.isChecked()) await box.uncheck();
  }
  await expect(page.locator("li", { hasText: "Distance visual acuity" }).locator("input[type=checkbox]")).toBeChecked();
  await page.getByRole("button", { name: /^begin$/i }).click();
  await page.getByRole("button", { name: /understand and agree/i }).click();
  await page.getByRole("button", { name: /continue without camera/i }).click();
  await page.getByRole("button", { name: /continue to calibration/i }).click();
  await page.fill("#width", "300");
  // Distance chart via a mirror: 120 cm to the mirror + 130 cm back to the screen.
  await page.getByLabel(/watch the screen in a mirror/i).check();
  await page.fill("#to-mirror", "120");
  await page.fill("#mirror-to-screen", "130");
  await expect(page.getByText(/Total path:/)).toContainText("2.50 m");
  for (const box of await page.locator("label.check input").all()) await box.check();
  await page.getByRole("button", { name: /calibrate and continue/i }).click();
  await expect(page.getByRole("button", { name: /i'm ready/i })).toBeVisible({ timeout: 15_000 });

  let sawMirror = false;
  for (let step = 0; step < 500; step++) {
    if (/\/results\//.test(page.url())) break;
    if (await page.getByText("Scoring your answers").count()) { await page.waitForTimeout(300); continue; }
    if (await page.getByRole("button", { name: /i'm ready/i }).count()) {
      await page.getByRole("button", { name: /i'm ready/i }).click();
      continue;
    }
    if (await page.locator('[data-testid="stimulus"]').count()) {
      const head = (await page.locator(".test-head .t-label").innerText({ timeout: 1500 }).catch(() => "")).toLowerCase();
      if (!head) continue;
      if (head.includes("distance visual acuity") && (await page.locator(".assess-mirror").count())) {
        // The distance chart was calibrated via a mirror: the panel is drawn mirrored.
        // Recorded rather than asserted here, because the screen can switch eyes mid-read.
        sawMirror = true;
      }
      if (head.includes("acuity") || head.includes("contrast")) {
        const badges = (await page.locator(".badge").allInnerTexts().catch(() => [] as string[])).join(" ");
        const logmar = /logMAR ([\d.]+)/.exec(badges);
        const logcs = /log CS ([\d.]+)/.exec(badges);
        const seen = await orientation(page);
        if (seen === null) continue;
        let direction = seen;
        const offered = (await page.locator(".choice").allInnerTexts()).map((text) => text.trim().toLowerCase());
        const wrong = offered.find((choice) => choice !== direction) ?? direction;
        if (logmar && Number(logmar[1]) < 0.5 && Number(logmar[1]) > 0.35) {
          // Smallest letters: the explicit "can't see" answer, scored as a miss.
          await page.getByRole("button", { name: /i can.t see the letter/i }).click({ timeout: 3000 }).catch(() => undefined);
          continue;
        }
        if (logmar && Number(logmar[1]) < 0.5) direction = wrong;
        if (logcs && Number(logcs[1]) > 1.3) {
          // Too faint to see: use the explicit "can't see" answer, which is scored as a miss.
          await page.getByRole("button", { name: /i can.t see the letter/i }).click({ timeout: 3000 }).catch(() => undefined);
          continue;
        }
        await page.getByRole("button", { name: `Open side points ${direction}` }).click({ timeout: 3000 }).catch(() => undefined);
      } else if (head.includes("amsler")) {
        // Fresh grid: mark two squares with the keyboard, say the dot stayed visible, submit.
        // Re-entered while the answer is in flight: do nothing and let the loop spin.
        if (await page.getByText("No squares marked.").count()) {
          const grid = page.getByRole("application", { name: /amsler grid/i });
          await grid.focus({ timeout: 3000 }).catch(() => undefined);
          await page.keyboard.press("ArrowLeft");
          await page.keyboard.press("Space");
          await page.keyboard.press("ArrowDown");
          await page.keyboard.press("Space");
          await expect(page.getByText(/2 squares marked/)).toBeVisible();
          await page.getByRole("radio", { name: /yes, always/i }).click();
          await page.getByRole("button", { name: /done marking/i }).click({ timeout: 3000 }).catch(() => undefined);
        } else {
          await page.waitForTimeout(200);
        }
      } else if (head.includes("colour")) {
        // Always "I can't see a number": blind answers must yield "not interpretable", never a score.
        await page.getByRole("button", { name: /i can.t see a number/i }).click({ timeout: 3000 }).catch(() => undefined);
      } else {
        await page.getByRole("button", { name: /all lines look equally dark/i }).click({ timeout: 3000 }).catch(() => undefined);
      }
      continue;
    }
    expect(await page.locator(".alert-bad").count(), await page.locator(".alert-bad").allInnerTexts().then((t) => t.join("\n"))).toBe(0);
    await page.waitForTimeout(200);
  }
  await expect(page).toHaveURL(/\/results\//, { timeout: 30_000 });
  expect(sawMirror, "the distance chart was drawn mirrored at least once").toBe(true);
  return page.url().split("/results/")[1]!;
}

test.describe.configure({ mode: "serial" });

test("register, complete an assessment, review, sign out and back in, recover password", async ({ page }) => {
  test.setTimeout(480_000);
  const username = `e2e_${Date.now()}`;
  const recoveryCode = await setupSession(page, username);

  const resultId = await runAssessment(page);
  await expect(page.getByText("Screening summary")).toBeVisible();
  await expect(page.getByText(/not a diagnosis/i).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Near visual acuity" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Colour vision" })).toBeVisible();
  await expect(page.getByText(/not interpretable/i).first()).toBeVisible(); // blind colour answers never become a score
  const download = await page.request.get(`/api/backend/api/v1/assessments/${resultId}/result/download`);
  expect(download.status()).toBe(200);
  expect(await download.text()).toContain("IRIS vision screening summary");

  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(axe.violations.filter((v) => ["serious", "critical"].includes(v.impact ?? "")), JSON.stringify(axe.violations, null, 2)).toEqual([]);

  await page.goto("/history");
  await expect(page.locator("table tbody tr")).toHaveCount(1);
  await expect(page.locator("table")).toContainText("completed");

  await page.goto("/dashboard");
  await page.getByRole("button", { name: /sign out/i }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/history");
  await expect(page.getByText(/no assessments yet/i)).toBeVisible();

  await page.goto("/login");
  await page.fill("#username", username);
  await page.fill("#password", "correct-horse-battery");
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(page.locator(".t-label", { hasText: "Latest result" })).toBeVisible({ timeout: 15_000 });
  await page.goto(`/results/${resultId}`);
  await expect(page.getByText("Screening summary")).toBeVisible();

  await page.goto("/dashboard");
  await page.getByRole("button", { name: /sign out/i }).click();
  await page.goto("/recover");
  await page.fill("#username", username);
  await page.fill("#recovery_code", recoveryCode);
  await page.fill("#new_password", "another-long-password");
  await page.fill("#confirm", "another-long-password");
  await page.click("button[type=submit]");
  await expect(page.getByText(/password reset/i).first()).toBeVisible();
  await page.goto("/login");
  await page.fill("#username", username);
  await page.fill("#password", "another-long-password");
  await page.click("button[type=submit]");
  await expect(page).toHaveURL(/\/dashboard/);
});

test("refresh in the middle of an assessment resumes at the same test", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/assess");
  // Everything the browser can do without a webcam: both acuity charts, contrast,
  // colour, astigmatism and the Amsler grid. The photo checks need a real camera.
  for (const title of ["Eye alignment photo", "Pupil reflex photo"]) {
    const box = page.locator("li", { hasText: title }).locator("input[type=checkbox]");
    if (await box.isChecked()) await box.uncheck();
  }
  await expect(page.locator("li", { hasText: "Distance visual acuity" }).locator("input[type=checkbox]")).toBeChecked();
  await page.getByRole("button", { name: /^begin$/i }).click();
  await page.getByRole("button", { name: /understand and agree/i }).click();
  await page.getByRole("button", { name: /continue without camera/i }).click();
  await page.getByRole("button", { name: /continue to calibration/i }).click();
  await page.fill("#width", "300");
  // Distance chart via a mirror: 120 cm to the mirror + 130 cm back to the screen.
  await page.getByLabel(/watch the screen in a mirror/i).check();
  await page.fill("#to-mirror", "120");
  await page.fill("#mirror-to-screen", "130");
  await expect(page.getByText(/Total path:/)).toContainText("2.50 m");
  for (const box of await page.locator("label.check input").all()) await box.check();
  await page.getByRole("button", { name: /calibrate and continue/i }).click();
  await expect(page.getByText(/test 1 of 6/i)).toBeVisible({ timeout: 15_000 });
  await page.reload();
  await expect(page.getByText(/test 1 of 6/i)).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: /^exit$/i }).click();
  await page.getByRole("button", { name: /leave and cancel/i }).click();
  await expect(page).toHaveURL(/\/dashboard/);
});

test("invalid registration input is explained inline", async ({ page }) => {
  await page.goto("/register");
  await page.fill("#username", "x");
  await page.fill("#password", "short");
  await page.fill("#confirm", "different");
  await page.click("button[type=submit]");
  await expect(page.getByText(/3 to 64 characters/)).toBeVisible();
  await expect(page.getByText(/at least 10 characters/i).last()).toBeVisible();
  await expect(page.getByText(/do not match/i)).toBeVisible();
});

test("backend unavailable shows a proper error state instead of fake data", async ({ page }) => {
  await page.route("**/api/backend/api/v1/assessments", (route) => route.abort("failed"));
  await page.goto("/dashboard");
  await expect(page.locator(".alert-bad")).toContainText(/could not be reached/i);
});

test("camera permission denied still allows the assessment to continue", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia: async () => { throw new DOMException("Permission denied", "NotAllowedError"); } },
    });
  });
  await page.goto("/assess");
  // Everything the browser can do without a webcam: both acuity charts, contrast,
  // colour, astigmatism and the Amsler grid. The photo checks need a real camera.
  for (const title of ["Eye alignment photo", "Pupil reflex photo"]) {
    const box = page.locator("li", { hasText: title }).locator("input[type=checkbox]");
    if (await box.isChecked()) await box.uncheck();
  }
  await expect(page.locator("li", { hasText: "Distance visual acuity" }).locator("input[type=checkbox]")).toBeChecked();
  await page.getByRole("button", { name: /^begin$/i }).click();
  await page.getByRole("button", { name: /understand and agree/i }).click();
  await page.getByRole("button", { name: /allow camera check/i }).click();
  await expect(page.locator(".alert-bad")).toContainText(/camera/i);
  await page.getByRole("button", { name: /continue without camera/i }).click();
  await expect(page.getByRole("button", { name: /continue to calibration/i })).toBeEnabled();
  await page.getByRole("button", { name: /^exit$/i }).click();
  await page.getByRole("button", { name: /leave and cancel/i }).click();
});
