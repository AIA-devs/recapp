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

async function centre(page: Page, id: string): Promise<{ x: number; y: number }> {
  const box = await page.evaluate((wanted) => {
    for (const element of document.querySelectorAll(`.rv-root [data-id="${wanted}"]`)) {
      const rect = element.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && element.closest('[visibility="hidden"]') === null) return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    }
    return null;
  }, id);
  if (!box) throw new Error(`${id} is not drawn`);
  return box;
}

async function drawn(page: Page, id: string): Promise<boolean> {
  return page.evaluate((wanted) => {
    const element = document.querySelector(`.rv-root [data-id="${wanted}"]`);
    return element ? getComputedStyle(element).visibility !== "hidden" && element.closest('[visibility="hidden"]') === null && element.getBoundingClientRect().width > 0 : false;
  }, id);
}

async function playing(page: Page): Promise<boolean> {
  return (await attr(page, '[data-testid="player"]', "data-playing")) !== null;
}

async function clicks(page: Page): Promise<void> {
  await open(page, "#/s/flow/playground/clickable-nodes?step=1&theme=light&layout=diagram&size=fit");
  expect("the scene with both kinds of node is drawn", (await attr(page, '[data-testid="visual"]', "data-state")) === "drawn");
  await page.click('[data-testid="play"]');
  await page.waitForTimeout(300);
  expect("the scene plays before the click", await playing(page));
  const canvasSize = () => page.evaluate(() => {
    const rect = document.querySelector(".visual-canvas")?.getBoundingClientRect();
    return rect ? `${String(Math.round(rect.width))}x${String(Math.round(rect.height))}` : "";
  });
  const sizeBefore = await canvasSize();
  const queue = await centre(page, "queue");
  await page.mouse.move(queue.x, queue.y);
  await page.waitForTimeout(100);
  expect("a node shows on hover that it answers a click", (await page.locator(".rv-root").first().evaluate((root) => (root as HTMLElement).style.cursor)) === "pointer");
  await page.mouse.click(queue.x, queue.y);
  await page.waitForTimeout(300);
  expect("a click on a plain node pauses playback", !(await playing(page)));
  expect("a click on a plain node shows the question", (await text(page, '[data-testid="ask"]')).includes("What do you want to know about “Events”?"));
  expect("the picture keeps its size while the question is shown, so nothing is laid out again", (await canvasSize()) === sizeBefore, `${sizeBefore} then ${await canvasSize()}`);
  await page.keyboard.type("Why a queue?");
  await page.keyboard.press("Enter");
  const sent = await text(page, '[data-testid="ask-sent"]');
  expect("Enter shows what the product would send: the question and the text of the selection", sent.includes("Why a queue?") && sent.includes("The viewer selected 1 object") && sent.includes("(id queue)"), sent.slice(0, 60).replace(/\n/g, " "));
  expect("what is sent does not change the size of the picture either", (await canvasSize()) === sizeBefore);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(100);
  expect("Escape closes the question", (await page.locator('[data-testid="ask"]').count()) === 0 && (await page.locator('[data-testid="say"]').count()) === 1);
  const provider = await centre(page, "provider");
  await page.mouse.click(provider.x, provider.y);
  await page.waitForTimeout(200);
  expect("a click on a changed node with nothing inside, the outside service, asks too", (await text(page, '[data-testid="ask"]')).includes("“Email service”"));
  const empty = await page.locator(".rv-root").first().boundingBox();
  if (empty) await page.mouse.click(empty.x + 8, empty.y + empty.height - 8);
  await page.waitForTimeout(200);
  expect("a click on empty space clears the selection and closes the question", (await page.locator('[data-testid="ask"]').count()) === 0);
  await page.click('[data-testid="play"]');
  await page.waitForTimeout(200);
  const mailer = await centre(page, "mailer");
  await page.mouse.move(mailer.x, mailer.y);
  await page.waitForTimeout(100);
  expect("a node that can be entered shows the zoom-in cursor", (await page.locator(".rv-root").first().evaluate((root) => (root as HTMLElement).style.cursor)) === "zoom-in");
  await page.mouse.click(mailer.x, mailer.y);
  await page.waitForTimeout(700);
  expect("a click on a node with an inside pauses playback", !(await playing(page)));
  expect("a click on a node with an inside shows the inner picture", (await drawn(page, "render")) && !(await drawn(page, "db")));
  expect("entering a node asks nothing", (await page.locator('[data-testid="ask"]').count()) === 0);
  const render = await centre(page, "render");
  await page.mouse.click(render.x, render.y);
  await page.waitForTimeout(200);
  expect("an inner node without an inside asks", (await text(page, '[data-testid="ask"]')).includes("“renderEmail”"));
  await page.locator(".rv-root").first().focus();
  await page.keyboard.press("Escape");
  await page.waitForTimeout(100);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(100);
  const back = await page.evaluate(() => {
    const circle = document.querySelector(".rv-back circle");
    const rect = circle?.getBoundingClientRect();
    return rect ? { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 } : null;
  });
  expect("an entered node has its back control", back !== null);
  if (back) await page.mouse.click(back.x, back.y);
  await page.waitForTimeout(700);
  expect("the back control returns to the whole picture", (await drawn(page, "db")) && !(await drawn(page, "render")));
  await page.locator(".rv-root").first().focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  const step = await attr(page, '[data-testid="player"]', "data-step");
  await page.keyboard.press("Space");
  await page.waitForTimeout(150);
  expect("Space on an object the picture's keyboard focus is on selects it and does not play", !(await playing(page)) && (await attr(page, '[data-testid="player"]', "data-step")) === step && (await page.locator('[data-testid="ask"]').count()) === 1);
}

const TEMPLATE_CLICKS: { scene: string; id: string; label: string }[] = [
  { scene: "#/s/sequence/login?step=2&theme=light&size=fit", id: "api", label: "API" },
  { scene: "#/s/pipeline/recapp?step=2&theme=light&size=fit", id: "context", label: "Pull context" },
  { scene: "#/s/table/order-status?step=2&theme=light&size=fit", id: "orders#r2.customer", label: "orders row 2, customer" },
];

async function templateClicks(page: Page): Promise<void> {
  for (const { scene, id, label } of TEMPLATE_CLICKS) {
    const name = scene.slice(4, scene.indexOf("?"));
    await open(page, scene);
    await page.click('[data-testid="play"]');
    await page.waitForTimeout(300);
    expect(`${name}: the scene plays before the click`, await playing(page));
    const at = await centre(page, id);
    await page.mouse.move(at.x, at.y);
    await page.waitForTimeout(100);
    expect(`${name}: an object shows on hover that it answers a click`, (await page.locator(".rv-root").first().evaluate((root) => (root as HTMLElement).style.cursor)) === "pointer");
    await page.mouse.click(at.x, at.y);
    await page.waitForTimeout(300);
    expect(`${name}: a click on an object pauses playback`, !(await playing(page)));
    const asked = await text(page, '[data-testid="ask"]');
    expect(`${name}: a click on an object shows the question with its name`, asked.includes(`What do you want to know about “${label}”?`), asked.slice(0, 120).replace(/\n/g, " "));
    await page.keyboard.press("Escape");
    await page.waitForTimeout(100);
  }
}

async function place(page: Page): Promise<void> {
  await page.goto("about:blank");
  await open(page, "#/s/flow/playground/clickable-nodes?step=1&theme=light&layout=diagram&size=fit");
  const line = async () => ((await page.locator('[data-testid="place"]').count()) === 0 ? null : await text(page, '[data-testid="place"]'));
  expect("with no node open there is no place line", (await line()) === null);
  const mailer = await centre(page, "mailer");
  await page.mouse.click(mailer.x, mailer.y);
  await page.waitForTimeout(700);
  const inside = await line();
  expect("entering a node shows where the viewer is", inside?.startsWith('The viewer is looking inside "Mailer" in the picture') === true && inside.endsWith("The viewer opened it."), inside ?? "no line");
  const render = await centre(page, "render");
  await page.mouse.click(render.x, render.y);
  await page.waitForTimeout(200);
  expect("an inner node selected inside keeps the line", (await line())?.includes('inside "Mailer"') === true && (await page.locator('[data-testid="ask"]').count()) === 1);
  const root = await page.locator(".rv-root").first().boundingBox();
  if (root) await page.mouse.click(root.x + 8, root.y + root.height - 8);
  await page.waitForTimeout(500);
  expect("a click on empty space inside clears the selection and the line still names the node", (await page.locator('[data-testid="ask"]').count()) === 0 && (await line())?.includes('inside "Mailer"') === true, (await line()) ?? "no line");
  const back = await page.evaluate(() => {
    const rect = document.querySelector(".rv-back circle")?.getBoundingClientRect();
    return rect ? { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 } : null;
  });
  if (back) await page.mouse.click(back.x, back.y);
  await page.waitForTimeout(700);
  expect("going back out removes the line", back !== null && (await line()) === null && (await drawn(page, "db")));
}

async function selectedSigns(page: Page): Promise<number> {
  return page.evaluate(() => [...document.querySelectorAll(".rv-root .rv-sign-select, .rv-root .rv-sign-bracket")].filter((element) => element.closest('[visibility="hidden"]') === null && element.getBoundingClientRect().width > 0).length);
}

async function agent(page: Page): Promise<void> {
  await page.goto("about:blank");
  await open(page, "#/s/flow/playground/clickable-nodes?step=1&theme=light&layout=diagram&size=fit");
  const line = async () => ((await page.locator('[data-testid="place"]').count()) === 0 ? null : await text(page, '[data-testid="place"]'));
  const options = await page.locator('[data-testid="agent-pick"] option').allTextContents();
  expect("the stand-in for the agent lists the objects of the step and marks those that can be entered", options.some((option) => option.includes("Orders API · api") && option.includes("can be entered")) && options.some((option) => option.includes("Events · queue") && !option.includes("can be entered")), options.slice(0, 4).join(" | "));
  await page.selectOption('[data-testid="agent-pick"]', "api");
  await page.click('[data-testid="agent-show"]');
  await page.waitForTimeout(700);
  const inside = await line();
  expect("the agent shows a node with an inside: the inner picture and the place line appear", (await drawn(page, "handler")) && !(await drawn(page, "db")) && inside?.startsWith('The viewer is looking inside "Orders API" in the picture') === true && inside.endsWith("The viewer opened it."), inside ?? "no line");
  expect("the agent's showing asks nothing", (await page.locator('[data-testid="ask"]').count()) === 0);
  await page.click('[data-testid="agent-back"]');
  await page.waitForTimeout(700);
  expect("the picture is put back after the agent opened a node", (await drawn(page, "db")) && !(await drawn(page, "handler")) && (await line()) === null && (await selectedSigns(page)) === 0);
  await page.selectOption('[data-testid="agent-pick"]', "queue");
  await page.click('[data-testid="agent-show"]');
  await page.waitForTimeout(700);
  expect("the agent shows a plain node: it is selected and pointed at, and nothing is entered", (await selectedSigns(page)) > 0 && (await drawn(page, "db")) && (await line()) === null && (await page.locator('[data-testid="ask"]').count()) === 0);
  await page.click('[data-testid="agent-back"]');
  await page.waitForTimeout(700);
  expect("the picture is put back after the agent pointed", (await selectedSigns(page)) === 0 && (await drawn(page, "db")));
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

  await clicks(page);
  await templateClicks(page);
  await place(page);
  await agent(page);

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
