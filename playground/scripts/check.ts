import { chromium, type Page } from "playwright";

const BASE = process.env.PLAYGROUND_URL ?? "http://127.0.0.1:5190";
const failures: string[] = [];
const problems: string[] = [];

function expect(name: string, ok: boolean, detail = ""): void {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? `  (${detail})` : ""}`);
  if (!ok) failures.push(name);
}

async function open(page: Page, hash: string): Promise<void> {
  await page.goto(`${BASE}/${hash}`, { waitUntil: "networkidle" });
  if (hash.startsWith("#/s/")) await page.waitForSelector('[data-testid="visual"][data-state="drawn"]', { timeout: 20_000 }).catch(() => {});
  await page.waitForTimeout(500);
}

async function attr(page: Page, selector: string, name: string): Promise<string | null> {
  return page.locator(selector).first().getAttribute(name);
}

async function text(page: Page, selector: string): Promise<string> {
  return (await page.locator(selector).first().textContent()) ?? "";
}

async function main(): Promise<void> {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]).catch(() => {});
  const page = await context.newPage();
  page.on("console", (message) => {
    if (message.type() === "error") problems.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));

  await open(page, "#/s/flow/order-emails?theme=light&layout=diagram&size=fit");
  expect("the first scene is drawn before its first step", (await attr(page, '[data-testid="visual"]', "data-state")) === "drawn" && (await attr(page, '[data-testid="player"]', "data-step")) === "-1");
  const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.documentElement.scrollHeight <= window.innerHeight);
  expect("the page fits a 1280 by 800 window without scrolling", fits);
  await page.keyboard.press("Space");
  await page.waitForTimeout(2500);
  const playedStep = Number(await attr(page, '[data-testid="player"]', "data-step"));
  expect("Space plays and the scene goes on to the next step", playedStep >= 1, `step index ${String(playedStep)}`);
  const before = await text(page, '[data-testid="clock"]');
  await page.waitForTimeout(400);
  expect("the clock runs while playing", before !== (await text(page, '[data-testid="clock"]')));
  await page.keyboard.press("Space");
  const paused = await text(page, '[data-testid="clock"]');
  await page.waitForTimeout(400);
  expect("Space pauses the clock", paused === (await text(page, '[data-testid="clock"]')), paused);
  await page.keyboard.press("ArrowLeft");
  expect("left arrow goes one step back", Number(await attr(page, '[data-testid="player"]', "data-step")) === playedStep - 1);

  await open(page, "#/s/flow/order-emails?step=4&t=1500");
  expect("a link opens the step and the moment", (await text(page, '[data-testid="ref"]')).includes("flow/order-emails step 4") && (await text(page, '[data-testid="clock"]')).startsWith("1.50s"));
  await page.click('[data-testid="copy"]');
  await page.waitForTimeout(300);
  const copied = await text(page, '[data-testid="copied"]');
  expect("the copy button gives the ref with the time and a link", copied.includes("flow/order-emails step 4 t=1.50s") && copied.includes("#/s/flow/order-emails?step=4&t=1500"), copied.slice(0, 120));

  await open(page, "#/s/sequence/login?theme=dark&layout=split&motion=reduced&skin=library");
  expect("a link carries the theme, the stage, the motion and the colours", (await attr(page, "html", "data-scheme")) === "dark" && (await attr(page, '[data-testid="stage"]', "data-layout")) === "split" && (await attr(page, '[data-testid="visual"]', "data-skin")) === "library" && (await page.locator('.rv-root[data-theme="dark"]').count()) === 1);
  expect("the browser frame stands beside the visual", (await page.locator(".browser").count()) === 1);

  await page.setViewportSize({ width: 1440, height: 900 });
  await open(page, "#/s/flow/order-emails?theme=light&layout=diagram&list=0&panel=0");
  const boxes = await page.evaluate(`(() => {
    const rect = (selector) => { const element = document.querySelector(selector); if (!element) return null; const { left, right, width, height } = element.getBoundingClientRect(); return { left, right, width, height }; };
    return { stage: rect('[data-testid="stage"]'), rail: rect('[data-testid="rail"]') };
  })()`);
  const { stage, rail } = boxes as { stage: { right: number; width: number; height: number } | null; rail: { left: number; width: number } | null };
  const frame = stage ? (stage.height - 32) * 1.6 : 0;
  expect("at 1440 by 900 the stage has the frame's proportions and the product's rail stands beside it", stage !== null && rail !== null && Math.abs(stage.width - frame) <= 4 && rail.left >= stage.right && rail.width >= 260, stage && rail ? `stage ${String(Math.round(stage.width))}x${String(Math.round(stage.height))}, rail ${String(Math.round(rail.width))} wide` : "no stage or no rail");
  await open(page, "#/s/flow/order-emails?theme=light&layout=diagram&list=0&panel=0&size=full-width");
  expect("the wide view fills the whole width and has no rail", (await page.locator('[data-testid="rail"]').count()) === 0 && ((await page.locator('[data-testid="stage"]').first().boundingBox())?.width ?? 0) > 1400);
  await page.setViewportSize({ width: 1280, height: 800 });

  await open(page, "#/s/gen/auth-pkce/pkce-login?theme=light&layout=diagram&motion=full&skin=product&panel=1");
  expect("a visual the model wrote shows what the person asked and the plan", (await text(page, '[data-testid="panel"]')).includes("Add PKCE to the OAuth 2.0 strategy") && (await text(page, '[data-testid="panel"]')).includes("Must show"));

  await open(page, "#/animations?panel=0");
  await page.waitForTimeout(1500);
  const tiles = await page.locator('[data-testid="tile"]').count();
  const drawn = await page.locator('[data-testid="tile"] [data-testid="visual"][data-state="drawn"]').count();
  expect("the animations page has a tile for every item and draws those on screen", tiles >= 45 && drawn >= 3, `${String(tiles)} tiles, ${String(drawn)} drawn`);
  const seen = new Set<string>();
  for (let index = 0; index < 12; index += 1) {
    seen.add(await text(page, '[data-testid="tile"] .tile-step'));
    await page.waitForTimeout(300);
  }
  expect("a tile plays and starts over by itself", seen.has("before") && seen.has("step 1/1"), [...seen].join(" | "));

  await open(page, "#/signs");
  await page.waitForTimeout(1200);
  const light = await page.locator('[data-testid="sheet"] .rv-root[data-theme="light"]').count();
  const dark = await page.locator('[data-testid="sheet"] .rv-root[data-theme="dark"]').count();
  expect("the signs page draws each sheet in both themes", light >= 1 && light === dark, `${String(light)} light, ${String(dark)} dark`);

  await open(page, "#/gallery");
  expect("the gallery shows the video", (await page.locator('[data-testid="video"] video').count()) === 1);
  const ready = await page.evaluate(
    () =>
      new Promise<boolean>((resolve) => {
        const video = document.querySelector("video");
        if (!video) return resolve(false);
        if (video.readyState >= 1) return resolve(video.duration > 100);
        video.addEventListener("loadedmetadata", () => resolve(video.duration > 100), { once: true });
        window.setTimeout(() => resolve(false), 8000);
      }),
  );
  expect("the video file loads and is about three minutes long", ready);
  await open(page, "#/gallery/02-visuals-library/flow--order-emails");
  const thumbs = await page.locator(".thumb").count();
  expect("a folder of the gallery shows its pictures and a link to the live scene", thumbs >= 15 && (await page.locator('a[href="#/s/flow/order-emails"]').count()) >= 1, `${String(thumbs)} pictures`);
  await page.locator(".thumb").first().click();
  await page.waitForTimeout(300);
  expect("a picture opens large with its address", (await text(page, '[data-testid="lightbox"] .player-ref')).startsWith("gallery/02-visuals-library/flow--order-emails/"));

  await browser.close();
  for (const problem of problems) console.log(`PROBLEM ${problem}`);
  expect("no errors in the browser console", problems.length === 0, `${String(problems.length)} found`);
  if (failures.length > 0) process.exitCode = 1;
}

await main();
