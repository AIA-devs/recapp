import assert from "node:assert/strict";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { chromium, type Browser, type Page } from "playwright";
import { ROOT } from "../e2e/paths.js";
import { openHeadlessFrame, type HeadlessFrame } from "./headless.js";
import { embedProxies } from "./index.js";
import { localEmbedOrigin, rebased, renderPage } from "./picture.js";
import type { DriverEvent, Step } from "./protocol.js";
import type { EmbedProxy } from "./proxy.js";
import { noBrowser, openStage, startProduct, type Stage, type StartedProduct } from "./testing.js";

function step(text: string, action: Step["action"], extra: Partial<Step> = {}): Step {
  return { text, action, find: "", role: "", query: "", value: "", ...extra };
}

async function shareDiffering(page: Page, one: Buffer, other: Buffer): Promise<number> {
  return page.evaluate(
    async ([first, second]) => {
      const pixels = async (encoded: string): Promise<ImageData> => {
        const image = new Image();
        image.src = `data:image/png;base64,${encoded}`;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const drawing = canvas.getContext("2d") as CanvasRenderingContext2D;
        drawing.drawImage(image, 0, 0);
        return drawing.getImageData(0, 0, canvas.width, canvas.height);
      };
      const a = await pixels(first as string);
      const b = await pixels(second as string);
      if (a.width !== b.width || a.height !== b.height) return 1;
      let differing = 0;
      for (let at = 0; at < a.data.length; at += 4) {
        const distance = Math.abs((a.data[at] ?? 0) - (b.data[at] ?? 0)) + Math.abs((a.data[at + 1] ?? 0) - (b.data[at + 1] ?? 0)) + Math.abs((a.data[at + 2] ?? 0) - (b.data[at + 2] ?? 0));
        if (distance > 48) differing += 1;
      }
      return differing / (a.width * a.height);
    },
    [one.toString("base64"), other.toString("base64")],
  );
}

let browser: Browser;
let product: StartedProduct;
let stage: Stage;
let proxy: EmbedProxy;
let headless: HeadlessFrame | null = null;

before(async () => {
  if (noBrowser) return;
  browser = await chromium.launch({ headless: true });
  product = await startProduct(join(ROOT, "demo", "built", "landing"));
  stage = await openStage(product.url, browser);
  proxy = await embedProxies({ gate: { viewer: () => ({ allowed: true }) }, host: "127.0.0.1", port: 4821 })(product.url, () => {});
});

after(async () => {
  if (noBrowser) return;
  await headless?.close();
  await stage.close();
  await proxy.close();
  await browser.close();
  await product.stop();
});

test("the address the product is reached at from this machine follows where RECAPP listens", () => {
  assert.equal(localEmbedOrigin(39001), "http://127.0.0.1:39001");
  assert.equal(localEmbedOrigin(39001, "0.0.0.0"), "http://127.0.0.1:39001");
  assert.equal(localEmbedOrigin(39001, "100.111.31.16"), "http://100.111.31.16:39001");
  assert.equal(localEmbedOrigin(39001, "::1"), "http://[::1]:39001");
});

test("a page handed over as markup loads its files from the address it is drawn at", () => {
  assert.equal(rebased('<html><head><base href="http://claude-box:39001/a?b=1"><title>T</title></head></html>', "http://127.0.0.1:39001/a?b=1"), '<html><head><base href="http://127.0.0.1:39001/a?b=1"><title>T</title></head></html>');
  assert.equal(rebased("<html><head><title>T</title></head></html>", "http://127.0.0.1:1/"), '<html><head><base href="http://127.0.0.1:1/"><title>T</title></head></html>');
  assert.equal(rebased("<p>bare</p>", 'http://127.0.0.1:1/?q="x"&y=1'), '<base href="http://127.0.0.1:1/?q=&quot;x&quot;&amp;y=1"><p>bare</p>');
});

test("the picture drawn from the viewer's page looks like what the viewer sees", { skip: noBrowser }, async () => {
  await stage.open("/");
  await stage.link.send("act", { step: step("Types the name", "fill", { find: "label", query: "Name", value: "Ann Peterson" }), pace: "fast" });
  await stage.link.send("act", { step: step("Chooses the deep cleaning", "select", { find: "label", query: "Kind of cleaning", value: "deep" }), pace: "fast" });
  await stage.link.send("quiet", { limitMs: 2000 });
  const serialized = await stage.link.send("serialize", {});
  assert.ok(serialized.scroll.y > 200, "the form is below the first screen, so the page was scrolled to it");
  assert.match(serialized.html, /value="Ann Peterson"/);
  const seenByViewer = await stage.page.locator("#frame").screenshot({ type: "png", scale: "css", caret: "hide" });
  const drawn = await renderPage(browser, serialized, stage.origin);
  const judge = await browser.newPage();
  const differing = await shareDiffering(judge, seenByViewer, drawn);
  const blank = await renderPage(browser, { ...serialized, html: "<!doctype html><html><head></head><body></body></html>" }, stage.origin);
  const againstBlank = await shareDiffering(judge, seenByViewer, blank);
  await judge.close();
  assert.ok(differing < 0.002, `${(differing * 100).toFixed(3)}% of the picture differs from the viewer's page`);
  assert.ok(againstBlank > 0.02, `an empty page differs from the viewer's page in only ${(againstBlank * 100).toFixed(3)}% of the picture`);
});

test("a page from elsewhere is not drawn", { skip: noBrowser }, async () => {
  await assert.rejects(renderPage(browser, { url: "http://example.test/", title: "", viewport: { width: 100, height: 100 }, scroll: { x: 0, y: 0 }, html: "<p>x</p>" }, stage.origin), /not a page of the product/);
});

test("with no viewer the same driver runs the steps in a browser on this machine", { skip: noBrowser }, async () => {
  const events: DriverEvent["event"][] = [];
  headless = await openHeadlessFrame(browser, localEmbedOrigin(proxy.port));
  headless.onEvent((event) => events.push(event.event));
  const before = await headless.look();
  assert.equal(before.url, "/");
  assert.deepEqual(before.viewport, { width: 1280, height: 800 });
  assert.match(before.aria, /- heading "Request a cleaning" \[level=2\]/);
  await headless.act(step("Types the name", "fill", { find: "label", query: "Name", value: "Headless Hanna" }));
  await headless.act(step("Types the phone", "fill", { find: "label", query: "Phone", value: "(212) 555-0199" }));
  const chosen = await headless.act(step("Chooses the standard cleaning", "select", { find: "label", query: "Kind of cleaning", value: "standard" }));
  assert.match(chosen.chosen ?? "", /^Standard cleaning/);
  const sent = await headless.act(step("Sends the request", "click", { find: "role", role: "button", query: "Request a cleaning" }));
  assert.equal(sent.navigating, false);
  assert.match((await headless.look()).aria, /Headless Hanna|Thank/);
  const moved = await headless.act(step("Opens the requests", "goto", { value: "/requests" }));
  assert.equal(moved.url, "/requests");
  assert.match((await headless.look()).aria, /Headless Hanna/);
  assert.ok(events.includes("typed") && events.includes("ready"));
  const picture = await headless.picture();
  assert.deepEqual([...picture.subarray(0, 4)], [0x89, 0x50, 0x4e, 0x47]);
  const serialized = await headless.serialize();
  assert.match(serialized.html, /Headless Hanna/);
});

test("the browser on this machine takes the size a step of the show asks for", { skip: noBrowser }, async () => {
  assert.ok(headless);
  const resized = await headless.act(step("Makes the window as small as a phone", "viewport", { value: "phone" }));
  assert.equal(resized.box, null);
  assert.equal(resized.navigating, false);
  assert.equal(resized.url, "/requests");
  assert.deepEqual((await headless.look()).viewport, { width: 390, height: 844 });
  await headless.act(step("Makes the window wide again", "viewport", { value: "desktop" }));
  assert.deepEqual((await headless.look()).viewport, { width: 1280, height: 800 });
  await assert.rejects(headless.act(step("Makes the window huge", "viewport", { value: "5000x5000" })), /not a size RECAPP can show/);
});

test("the browser on this machine stays inside the product", { skip: noBrowser }, async () => {
  assert.ok(headless);
  await assert.rejects(headless.act(step("Leaves", "goto", { value: "https://example.test/" })), /outside the product/);
  assert.equal((await headless.look()).url, "/requests");
  await headless.close();
  await assert.rejects(headless.look());
  headless = null;
});
