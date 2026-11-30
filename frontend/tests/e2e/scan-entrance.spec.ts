import { expect, test } from "@playwright/test";

test("clinic entrance controls, optical layers and guarded exit", async ({ page }, info) => {
  test.setTimeout(70_000);
  await page.setViewportSize({width:1440,height:900});
  await page.goto("/scan");
  const start = page.getByRole("button",{name:"Start examination"});
  await expect(start).toBeVisible({timeout:20_000});
  if(await start.isDisabled()) {
    await page.getByRole("button",{name:"Retry loading guide"}).click();
    info.annotations.push({type:"protocol",description:"Reached the real guide using the retry control."});
  }
  await expect(start).toBeEnabled({timeout:16_000});
  const language = page.getByRole("combobox",{name:/Assistant reply language/});
  await language.focus(); await language.press("Enter"); await language.press("End"); await language.press("Enter");
  await expect(language).toContainText("हिन्दी");
  await page.reload(); await expect(language).toContainText("हिन्दी");
  await language.click(); await page.locator("h1").click(); await expect(language).toHaveAttribute("aria-expanded","false");
  await expect(page.locator('[aria-current="step"]')).toContainText("Welcome");
  const distance = page.getByRole("button",{name:/Distance vision/});
  if(await distance.isEnabled()){
    await distance.click(); await expect(distance).toHaveAttribute("aria-pressed","true");
    await expect(page.locator("figcaption")).toContainText("4 m");
  } else {await expect(distance).toContainText("Unavailable");}
  const near = page.getByRole("button",{name:/Near vision/});
  await near.click(); await expect(near).toHaveAttribute("aria-pressed","true");
  const box = (await near.boundingBox())!;
  const face = page.locator("[data-tilt-face]").first();
  for(const [x,y] of [[.15,.15],[.85,.15],[.15,.85],[.85,.85]]) {
    await page.mouse.move(box.x+x*box.width,box.y+y*box.height);
    await expect.poll(async()=>Math.sign(Number(await face.getAttribute("data-tilt-x")))).toBe(Math.sign(.5-y));
    await expect.poll(async()=>Math.sign(Number(await face.getAttribute("data-tilt-y")))).toBe(Math.sign(x-.5));
  }
  const canvas = page.locator("figure canvas");
  await expect(canvas).toBeVisible();
  const first = await canvas.screenshot();
  await page.mouse.move(170,425);
  await expect.poll(async()=>(await canvas.screenshot()).equals(first)).toBe(false);
  await page.screenshot({path:info.outputPath("clinic-desktop.png"),fullPage:true});
  await start.click(); await expect(page.getByRole("heading",{name:"Before we begin"})).toBeVisible();
  await expect(page.locator('[aria-current="step"]')).toContainText("Consent");
  await expect(canvas).toHaveCount(0);
  await page.getByRole("button",{name:"Exit clinic"}).click();
  await page.getByRole("button",{name:"Stay in clinic"}).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button",{name:"Exit clinic"}).click();
  await page.getByRole("dialog").getByRole("button",{name:"Exit clinic"}).click();
  await expect(page).toHaveURL(/\/$/);
});

test("compact progress, dark controls and reduced motion",async({page},info)=>{
  await page.emulateMedia({reducedMotion:"reduce",colorScheme:"dark"});
  await page.goto("/scan");
  await page.evaluate(()=>localStorage.setItem("theme","dark")); await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
  for(const width of [768,390]){
    await page.setViewportSize({width,height:844});
    await expect(page.getByRole("progressbar")).toHaveAttribute("value","1");
    await expect(page.locator("figure canvas")).toHaveCount(0);
    await expect(page.getByRole("combobox")).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await page.screenshot({path:info.outputPath(`clinic-${width}.png`),fullPage:true});
  }
  await page.getByRole("button",{name:"Exit clinic"}).click();
  await expect(page).toHaveURL(/\/$/);
});


test("welcome remains usable when WebGL is unavailable", async ({page})=>{
  await page.addInitScript(()=>Object.defineProperty(window,"WebGL2RenderingContext",{value:undefined}));
  await page.goto("/scan");
  await expect(page.getByRole("button",{name:"Start examination"})).toBeEnabled({timeout:20_000});
  await expect(page.locator("figure canvas")).toHaveCount(0);
  const fallback = page.locator("figure div").filter({visible:true});
  expect(await fallback.evaluateAll(nodes=>nodes.some(node=>getComputedStyle(node).backgroundImage.includes("clinic-iris.webp")))).toBe(true);
});

test("an unavailable protocol can be retried safely",async({browser})=>{
  const context = await browser.newContext({serviceWorkers:"block"});
  try {
    const page = await context.newPage();
    const route = "**/api/backend/api/v1/examinations/protocol";
    await page.route(route,r=>r.abort());
    await page.goto("http://127.0.0.1:"+ (process.env.PLAYWRIGHT_PORT ?? "3000") +"/scan");
    await expect(page.getByRole("button",{name:"Start examination"})).toBeDisabled();
    await expect(page.getByRole("alert").filter({hasText:"could not be loaded"})).toBeVisible();
    await page.unroute(route);
    await page.getByRole("button",{name:"Retry loading guide"}).click();
    await expect(page.getByRole("button",{name:"Start examination"})).toBeEnabled({timeout:16_000});
  } finally { await context.close(); }
});
