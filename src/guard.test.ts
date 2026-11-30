import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, beforeEach, test } from "node:test";
import { chromium, type Browser, type Page } from "playwright";
import { answeredDialog, GUARDED_CONTEXT, GUARDED_LAUNCH, guardPage, insideProduct, isLocal, mayLoad, refusedFrame, refusedNavigation, refusedWindow, sameProduct, type Refusal } from "./guard.js";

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
    "http://127.0.0.2.example:4000/",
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
    "http://10.0.0.5:4000/",
    "http://claude-box:4000/",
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
  assert.equal(insideProduct("http://127.0.0.1:4870/x", PRODUCT, known), "http://localhost:4000/x", "the names of this machine are one host");
  assert.throws(() => insideProduct("http://example.com:4870/", PRODUCT, known), /Only addresses of the product/);
  assert.throws(() => insideProduct("http://localhost:4870/", PRODUCT, ["", "not an address"]), /Only addresses of the product/);
});

test("localhost, 127.0.0.1 and ::1 on the same port are the same product", () => {
  assert.equal(insideProduct("http://127.0.0.1:4000/ideas", PRODUCT), "http://127.0.0.1:4000/ideas");
  assert.equal(insideProduct("http://[::1]:4000/", PRODUCT), "http://[::1]:4000/");
  assert.equal(sameProduct(new URL("http://app.localhost:4000/"), new URL(PRODUCT)), true);
  assert.equal(sameProduct(new URL("http://127.0.0.1:4001/"), new URL(PRODUCT)), false);
  assert.equal(sameProduct(new URL("https://127.0.0.1:4000/"), new URL(PRODUCT)), false);
  assert.equal(sameProduct(new URL("http://localhost/"), new URL("http://127.0.0.1:80/")), true);
  assert.equal(sameProduct(new URL("http://10.0.0.5:4000/"), new URL("http://10.0.0.6:4000/")), false);
});

test("the top of the page may load only the product and a short list of harmless addresses", () => {
  for (const url of ["http://localhost:4000/ideas", "http://127.0.0.1:4000/", "about:blank", "about:srcdoc", "blob:http://localhost:4000/3f1c"]) {
    assert.equal(mayLoad(url, PRODUCT, true), true, url);
  }
  for (const url of ["http://localhost:4001/", "https://localhost:4000/", "https://example.com/", "blob:http://localhost:4001/3f1c", "blob:nonsense", "data:text/html,hello", "file:///etc/passwd", "javascript:alert(1)", "about:config", "ftp://example.com/", "not an address", ""]) {
    assert.equal(mayLoad(url, PRODUCT, true), false, url);
  }
});

test("a frame inside the page may show the public web, but nothing else on this machine or its network", () => {
  for (const url of ["http://localhost:4000/embed", "https://www.youtube.com/embed/x", "https://js.stripe.com/v3/", "about:blank", "about:srcdoc"]) {
    assert.equal(mayLoad(url, PRODUCT, false), true, url);
  }
  for (const url of ["http://localhost:4821/", "http://127.0.0.1:9/", "http://[::1]:9/", "http://10.1.2.3/", "http://192.168.0.10/", "http://172.20.0.2:5432/", "http://100.111.31.16:3773/", "http://169.254.169.254/latest/meta-data", "http://claude-box:4821/", "http://printer.local/", "http://[fd7a:115c:a1e0::1]/", "data:text/html,hello", "file:///etc/passwd"]) {
    assert.equal(mayLoad(url, PRODUCT, false), false, url);
  }
});

test("names and addresses of this machine and its network are told from the public web", () => {
  for (const name of ["localhost", "app.localhost", "127.0.0.1", "127.8.9.1", "[::1]", "0.0.0.0", "10.0.0.1", "172.16.0.1", "172.31.255.1", "192.168.1.1", "169.254.1.1", "100.64.0.1", "100.127.0.1", "[fc00::1]", "[fe80::1]", "nas.local", "intranet"]) {
    assert.equal(isLocal(name), true, name);
  }
  for (const name of ["example.com", "172.32.0.1", "100.128.0.1", "11.0.0.1", "192.169.1.1", "[2606:4700::1111]", "localhost.example.com"]) {
    assert.equal(isLocal(name), false, name);
  }
});

test("a refused sign-in is told apart, with the provider it wanted", () => {
  const refused = refusedNavigation("https://idp.example.com/realms/acme/protocol/openid-connect/auth?client_id=spa&redirect_uri=http%3A%2F%2Flocalhost%3A4000%2Fcallback&response_type=code&state=1", PRODUCT);
  assert.equal(refused.signIn, "https://idp.example.com");
  assert.equal(refused.breaks, true);
  assert.match(refused.text, /tried to go to https:\/\/idp\.example\.com to sign in, which only the person can do: they sign in from the recap page/);
  assert.doesNotMatch(refused.text, /state=1/);
  assert.equal(refusedNavigation("http://localhost:9/x", PRODUCT).signIn, undefined);
});

test("what was refused is said in plain words", () => {
  assert.match(refusedNavigation("http://localhost:9/x", PRODUCT).text, /tried to go to http:\/\/localhost:9\/x, which is outside the product at http:\/\/localhost:4000, so it stayed where it was/);
  assert.match(refusedWindow("http://localhost:9/x").text, /tried to open http:\/\/localhost:9\/x in another window/);
  assert.match(refusedWindow("").text, /tried to open a new window in another window|tried to open a new window/);
  assert.match(answeredDialog("confirm", "Delete it?").text, /showed a confirm dialog saying "Delete it\?"\. It was answered with Cancel\./);
  assert.match(answeredDialog("alert", "Saved").text, /showed an alert saying "Saved"\. It was closed\./);
  assert.equal(answeredDialog("alert", "x".repeat(1000)).text.length < 400, true);
  assert.match(refusedFrame("http://localhost:9/x", PRODUCT).text, /A frame inside the page tried to load http:\/\/localhost:9\/x, .* so it was left empty/);
  assert.deepEqual([refusedNavigation("http://x/", PRODUCT).breaks, refusedWindow("").breaks, refusedFrame("http://x/", PRODUCT).breaks, answeredDialog("alert", "").breaks], [true, true, false, false]);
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
    if (req.url === "/sw.js") return res.writeHead(200, { "content-type": "text/javascript" }).end("self.addEventListener('fetch', () => {})");
    res.setHeader("content-type", "text/html");
    if (req.url === "/inner") return res.end(`<title>Inner</title><a id="out" href="${elsewhere}/from-inside-a-frame">out</a>`);
    if (req.url === "/framed") {
      return res.end(`<title>Framed</title>
        <iframe src="${elsewhere}/in-frame" width="50" height="20"></iframe>
        <iframe src="${elsewhere.replace("127.0.0.1", "localhost")}/in-frame-by-name" width="50" height="20"></iframe>
        <iframe name="inner" src="/inner" width="200" height="40"></iframe>
        <iframe srcdoc="<p>written in place</p>" width="50" height="20"></iframe>`);
    }
    res.end(`<title>Product ${req.url}</title>
      <a id="link" href="${elsewhere}/by-link">link</a>
      <a id="redirect" href="/redirect">redirect</a>
      <a id="hop" href="/hop">hop</a>
      <a id="blank" target="_blank" href="${elsewhere}/by-new-tab">blank</a>
      <a id="inside-blank" target="_blank" href="/inside">inside blank</a>
      <a id="inside" href="/inside">inside</a>
      <a id="by-name" href="${origin.replace("127.0.0.1", "localhost")}/by-name">by name</a>
      <a id="file" href="/file">file</a>
      <form method="post" action="${elsewhere}/by-form"><button id="post">post</button></form>
      <form method="post" target="_blank" action="${elsewhere}/by-form-window"><button id="post-window">post</button></form>
      <button id="script" onclick="location.href='${elsewhere}/by-script'">script</button>
      <button id="open" onclick="window.open('${elsewhere}/by-open')">open</button>
      <button id="empty" onclick="window.open('')">empty</button>
      <button id="ask" onclick="document.title='answer:'+confirm('Sure?')">ask</button>`);
  });
  origin = await listen(product);
  browser = await chromium.launch({ headless: true, ...GUARDED_LAUNCH });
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

async function click(id: string, options: { modifiers?: ("Control" | "Shift")[]; button?: "middle" } = {}): Promise<void> {
  await page.locator(`#${id}`).click(options);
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

for (const [id, said, options] of [
  ["blank", "by-new-tab", {}],
  ["open", "by-open", {}],
  ["inside-blank", "inside", {}],
  ["post-window", "by-form-window", {}],
  ["link", "by-link", { modifiers: ["Control"] }],
  ["link", "by-link", { modifiers: ["Shift"] }],
  ["link", "by-link", { button: "middle" }],
] as const) {
  test(`a new window through "${id}"${"modifiers" in options ? ` with ${options.modifiers[0]}` : "button" in options ? " with the middle button" : ""} is not opened, and nothing is fetched for it`, { skip }, async () => {
    await click(id, { ...options, modifiers: "modifiers" in options ? [...options.modifiers] : undefined });
    assert.equal(page.url(), `${origin}/start`);
    assert.equal(page.context().pages().length, 1);
    assert.deepEqual(hits, []);
    assert.deepEqual(
      refusals.map((refusal) => [refusal.kind, refusal.breaks]),
      [["window", true]],
    );
    assert.match(refusals[0]?.text ?? "", new RegExp(`tried to open \\S+/${said} in another window`));
  });
}

test("a new window without an address is not opened and is reported", { skip }, async () => {
  await click("empty");
  assert.equal(page.context().pages().length, 1);
  assert.deepEqual(
    refusals.map((refusal) => refusal.kind),
    ["window"],
  );
  assert.match(refusals[0]?.text ?? "", /tried to open a new window/);
});

test("moving around inside the product is left alone, under either name of this machine", { skip }, async () => {
  await click("inside");
  assert.equal(page.url(), `${origin}/inside`);
  await click("by-name");
  assert.equal(page.url(), `${origin.replace("127.0.0.1", "localhost")}/by-name`);
  assert.deepEqual(refusals, []);
});

test("a frame may show the product, but another service on this machine is refused inside a frame too", { skip }, async () => {
  await page.goto(`${origin}/framed`);
  await page.waitForLoadState("networkidle");
  assert.deepEqual(hits, [], "the frames that point at the other service were never fetched");
  assert.deepEqual(
    refusals.map((refusal) => [refusal.kind, refusal.breaks]),
    [
      ["frame", false],
      ["frame", false],
    ],
  );
  assert.equal(page.frame({ name: "inner" })?.url(), `${origin}/inner`);
  refusals.length = 0;
  await page.frame({ name: "inner" })?.locator("#out").click();
  await page.waitForTimeout(500);
  assert.deepEqual(hits, [], "a link followed inside a frame does not get out either");
  assert.equal(page.frame({ name: "inner" })?.url(), `${origin}/inner`);
  assert.match(refusals[0]?.text ?? "", /A frame inside the page tried to load \S+\/from-inside-a-frame/);
  assert.equal(page.url(), `${origin}/framed`);
});

test("a service worker cannot be registered", { skip }, async () => {
  const registered = await page.evaluate(async () => {
    await navigator.serviceWorker.register("/sw.js").catch(() => {});
    return (await navigator.serviceWorker.getRegistrations()).length;
  });
  assert.equal(registered, 0);
  assert.equal(page.context().serviceWorkers().length, 0);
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
