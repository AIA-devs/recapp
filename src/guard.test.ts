import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, test } from "node:test";
import { chromium, type Browser, type Page } from "playwright";
import { answeredDialog, GUARDED_CONTEXT, guardPage, insideProduct, leavesProduct, refusedNavigation, refusedWindow, type Refusal } from "./guard.js";

const PRODUCT = "http://localhost:4000";

test("paths of the product are opened on the product", () => {
  assert.equal(insideProduct("/", PRODUCT), "http://localhost:4000/");
  assert.equal(insideProduct("", PRODUCT), "http://localhost:4000/");
  assert.equal(insideProduct("/ideas?sort=top#first", PRODUCT), "http://localhost:4000/ideas?sort=top#first");
  assert.equal(insideProduct("settings", "http://localhost:4000/app/"), "http://localhost:4000/app/settings");
  assert.equal(insideProduct("http://localhost:4000/about", PRODUCT), "http://localhost:4000/about");
  assert.equal(insideProduct("/../../etc", PRODUCT), "http://localhost:4000/etc");
});

test("another host, port or scheme is refused, however it is written", () => {
  for (const value of [
    "http://127.0.0.1:4000/",
    "http://localhost:4821/api/shutdown",
    "http://localhost/",
    "https://localhost:4000/",
    "http://example.com/",
    "//127.0.0.1:1234/",
    "/\\127.0.0.1:1234/",
    "\\\\127.0.0.1:1234/",
    "/\t/127.0.0.1:1234/",
    " //127.0.0.1:1234/",
    "http:\\\\127.0.0.1:1234",
    "http://localhost:4000@127.0.0.1:1234/",
    "http://localhost:4000.example.com/",
    "file:///etc/passwd",
    "javascript:alert(1)",
    "data:text/html,hello",
    "about:blank",
    "view-source:http://localhost:4000/",
    "http://[::1]:4000/",
  ]) {
    assert.throws(() => insideProduct(value, PRODUCT), /Only addresses of the product at http:\/\/localhost:4000 can be opened/, value);
  }
});

test("an address that cannot be read is refused", () => {
  assert.throws(() => insideProduct("http://", PRODUCT), /Only addresses of the product/);
});

test("an address written with the origin the brief or the recording used is opened on the product as it runs now", () => {
  const known = ["http://localhost:4870", "http://localhost:40833/"];
  assert.equal(insideProduct("http://localhost:4870/ideas?sort=top#first", PRODUCT, known), "http://localhost:4000/ideas?sort=top#first");
  assert.equal(insideProduct("http://localhost:40833", PRODUCT, known), "http://localhost:4000/");
  assert.equal(insideProduct("/about", PRODUCT, known), "http://localhost:4000/about");
  assert.throws(() => insideProduct("http://localhost:4871/", PRODUCT, known), /Only addresses of the product/);
  assert.throws(() => insideProduct("http://127.0.0.1:4870/", PRODUCT, known), /Only addresses of the product/);
  assert.throws(() => insideProduct("http://localhost:4870/", PRODUCT, ["", "not an address"]), /Only addresses of the product/);
});

test("only web addresses of another origin count as leaving the product", () => {
  assert.equal(leavesProduct("http://localhost:4000/ideas", PRODUCT), false);
  assert.equal(leavesProduct("about:blank", PRODUCT), false);
  assert.equal(leavesProduct("http://localhost:4001/", PRODUCT), true);
  assert.equal(leavesProduct("http://127.0.0.1:4000/", PRODUCT), true);
  assert.equal(leavesProduct("https://localhost:4000/", PRODUCT), true);
  assert.equal(leavesProduct("not an address", PRODUCT), true);
});

test("what was refused is said in plain words", () => {
  assert.match(refusedNavigation("http://localhost:9/x", PRODUCT).text, /tried to go to http:\/\/localhost:9\/x, which is outside the product at http:\/\/localhost:4000, so it stayed where it was/);
  assert.match(refusedWindow("http://localhost:9/x").text, /tried to open http:\/\/localhost:9\/x in another window/);
  assert.match(refusedWindow("").text, /tried to open a new window in another window|tried to open a new window/);
  assert.match(answeredDialog("confirm", "Delete it?").text, /showed a confirm dialog saying "Delete it\?"\. It was answered with Cancel\./);
  assert.match(answeredDialog("alert", "Saved").text, /showed an alert saying "Saved"\. It was closed\./);
  assert.equal(answeredDialog("alert", "x".repeat(1000)).text.length < 400, true);
  assert.deepEqual([refusedNavigation("http://x/", PRODUCT).breaks, refusedWindow("").breaks, answeredDialog("alert", "").breaks], [true, true, false]);
});

const hasBrowser = await chromium.launch({ headless: true }).then(
  (found) => found.close().then(() => true),
  () => false,
);
const skip = hasBrowser ? false : "the Playwright browser is not installed";

let browser: Browser;
let product: Server;
let other: Server;
let origin = "";
let elsewhere = "";
let page: Page;
const hits: string[] = [];
const refusals: Refusal[] = [];

function listen(server: Server): Promise<string> {
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`)));
}

before(async () => {
  if (!hasBrowser) return;
  other = createServer((req, res) => {
    hits.push(`${req.method} ${req.url}`);
    res.setHeader("content-type", "text/html");
    res.end("<title>Another service</title>");
  });
  elsewhere = await listen(other);
  product = createServer((req, res) => {
    if (req.url === "/redirect") return res.writeHead(302, { location: `${elsewhere}/by-redirect` }).end();
    if (req.url === "/hop") return res.writeHead(302, { location: "/redirect" }).end();
    if (req.url === "/file") return res.writeHead(200, { "content-type": "application/octet-stream", "content-disposition": "attachment; filename=data.bin" }).end("data");
    res.setHeader("content-type", "text/html");
    res.end(`<title>Product ${req.url}</title>
      <a id="link" href="${elsewhere}/by-link">link</a>
      <a id="redirect" href="/redirect">redirect</a>
      <a id="hop" href="/hop">hop</a>
      <a id="blank" target="_blank" href="${elsewhere}/by-new-tab">blank</a>
      <a id="inside-blank" target="_blank" href="/inside">inside blank</a>
      <a id="inside" href="/inside">inside</a>
      <a id="file" href="/file">file</a>
      <form method="post" action="${elsewhere}/by-form"><button id="post">post</button></form>
      <button id="script" onclick="location.href='${elsewhere}/by-script'">script</button>
      <button id="open" onclick="window.open('${elsewhere}/by-open')">open</button>
      <button id="empty" onclick="window.open('')">empty</button>
      <button id="ask" onclick="document.title='answer:'+confirm('Sure?')">ask</button>
      <iframe src="${elsewhere}/in-frame" width="50" height="20"></iframe>`);
  });
  origin = await listen(product);
  browser = await chromium.launch({ headless: true });
});

beforeEach(async () => {
  if (!hasBrowser) return;
  await page?.context().close();
  const context = await browser.newContext({ ...GUARDED_CONTEXT });
  page = await context.newPage();
  await guardPage(context, page, origin, (refusal) => refusals.push(refusal));
  await page.goto(`${origin}/start`);
  await page.waitForLoadState("networkidle");
  hits.length = 0;
  refusals.length = 0;
});

after(async () => {
  await browser?.close();
  for (const server of [product, other]) if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
});

async function click(id: string): Promise<void> {
  await page.locator(`#${id}`).click();
  await page.waitForLoadState("load").catch(() => {});
  await page.waitForTimeout(500);
}

for (const [id, address] of [
  ["link", "by-link"],
  ["post", "by-form"],
  ["script", "by-script"],
  ["redirect", "by-redirect"],
  ["hop", "by-redirect"],
] as const) {
  test(`leaving the product through "${id}" is refused: the page stays and nothing reaches the other service`, { skip }, async () => {
    await click(id);
    assert.equal(page.url(), `${origin}/start`);
    assert.equal(await page.title(), "Product /start");
    assert.deepEqual(hits, []);
    assert.deepEqual(
      refusals.map((refusal) => [refusal.kind, refusal.breaks]),
      [["navigation", true]],
    );
    assert.match(refusals[0]?.text ?? "", new RegExp(`tried to go to ${elsewhere}/${address}`));
  });
}

for (const [id, said] of [
  ["blank", "by-new-tab"],
  ["open", "by-open"],
  ["inside-blank", "inside"],
] as const) {
  test(`a new window through "${id}" is not opened, and nothing is fetched for it`, { skip }, async () => {
    await click(id);
    assert.equal(page.url(), `${origin}/start`);
    assert.equal(page.context().pages().length, 1);
    assert.deepEqual(hits, []);
    assert.deepEqual(
      refusals.map((refusal) => refusal.kind),
      ["window"],
    );
    assert.match(refusals[0]?.text ?? "", new RegExp(`tried to open \\S+/${said} in another window`));
  });
}

test("a new window without an address is closed and reported", { skip }, async () => {
  await click("empty");
  assert.equal(page.context().pages().length, 1);
  assert.deepEqual(
    refusals.map((refusal) => refusal.kind),
    ["window"],
  );
  assert.match(refusals[0]?.text ?? "", /tried to open a new window/);
});

test("moving around inside the product, and frames from elsewhere, are left alone", { skip }, async () => {
  await page.reload();
  await page.waitForLoadState("networkidle");
  assert.deepEqual(hits, ["GET /in-frame"]);
  await click("inside");
  assert.equal(page.url(), `${origin}/inside`);
  assert.deepEqual(refusals, []);
});

test("a dialog is answered with Cancel and reported with its text", { skip }, async () => {
  await click("ask");
  assert.equal(await page.title(), "answer:false");
  assert.deepEqual(
    refusals.map((refusal) => [refusal.kind, refusal.breaks]),
    [["dialog", false]],
  );
  assert.match(refusals[0]?.text ?? "", /saying "Sure\?"/);
});

test("a download is not accepted and is reported", { skip }, async () => {
  await click("file");
  assert.equal(page.url(), `${origin}/start`);
  assert.deepEqual(
    refusals.map((refusal) => [refusal.kind, refusal.breaks]),
    [["download", false]],
  );
});
