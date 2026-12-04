import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import type { Beat } from "./presentation.js";
import { ariaFileOf, closeAllRecorders, PageHung, Recorder, SignInNeeded, StepError } from "./recorder.js";

test("what a snapshot's page contained is kept next to its picture", () => {
  assert.equal(ariaFileOf("0004.png"), "0004.aria.yml");
});

const hasBrowser = await chromium.launch({ headless: true }).then(
  (found) => found.close().then(() => true),
  () => false,
);
const skip = hasBrowser ? false : "the Playwright browser is not installed";

function beat(text: string, action: Beat["action"], extra: Partial<Beat> = {}): Beat {
  return { kind: "do", text, action, find: "", role: "", query: "", value: "", ...extra };
}

function follow(name: string): Beat {
  return beat(`Follow ${name}`, "click", { find: "role", role: "link", query: name });
}

let product: Server;
let other: Server;
let origin = "";
let elsewhere = "";
const hits: string[] = [];
let counted = 0;
const dirs: string[] = [];

function listen(server: Server): Promise<string> {
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`)));
}

async function folder(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "recapp-recorder-"));
  dirs.push(dir);
  return dir;
}

before(async () => {
  if (!hasBrowser) return;
  other = createServer((req, res) => {
    hits.push(`${req.method} ${req.url}`);
    res.end("another service");
  });
  elsewhere = await listen(other);
  product = createServer((req, res) => {
    if (req.url === "/away") return res.writeHead(302, { location: `${elsewhere}/by-redirect` }).end();
    res.setHeader("content-type", "text/html");
    if (req.url === "/empty") return res.end("");
    if (req.url === "/busy") {
      return res.end(
        `<title>Busy</title><style>body{margin:0}</style><ul id="panel" style="margin:0"><li>A1 free</li></ul><div style="height:680px"></div><label>Name <input></label><div style="height:600px"></div><script>setInterval(() => { const panel = document.getElementById("panel"); const item = document.createElement("li"); item.textContent = "A1 free"; panel.replaceChildren(item); }, 100)</script>`,
      );
    }
    if (req.url === "/far") {
      return res.end(
        `<title>Far</title><style>body{margin:0}</style><ul id="panel" style="margin:0"><li>B1 taken</li></ul><div style="height:700px"></div><button onclick="document.getElementById('panel').firstChild.textContent = 'B1 free'; document.getElementById('said').textContent = 'Cell B1 is open'">Open the cell</button><p id="said"></p><div style="height:600px"></div>`,
      );
    }
    if (req.url === "/long") {
      return res.end(
        `<title>Long</title><style>body{margin:0}.gap{height:1500px}button{display:block;height:40px}</style><div class="gap"></div><button onclick="const tiles = document.createElement('section'); tiles.id = 'tiles'; tiles.style.height = '120px'; tiles.textContent = 'Expired'; document.body.append(tiles)">Track</button><div style="height:20px"></div>`,
      );
    }
    if (req.url === "/login") {
      return res.end(`<title>Sign in</title><h1>Sign in</h1><button onclick="location.assign('${elsewhere}/realms/acme/auth?client_id=spa&redirect_uri=http%3A%2F%2Fapp%2Fcallback&response_type=code')">Login</button>`);
    }
    if (req.url === "/account") return res.end(`<title>Account</title><label>Password <input type="password"></label>`);
    if (req.url === "/sizes") {
      return res.end(
        `<title>Sizes</title><style>#menu{display:none}@media (max-width:600px){#side{display:none}#menu{display:block}}</style><nav id="side"><a href="/second">Second</a></nav><button id="menu">Menu</button><p id="seen"></p><script>const tell = () => (document.getElementById("seen").textContent = innerWidth + " " + (matchMedia("(pointer: coarse)").matches ? "touch" : "mouse")); tell(); addEventListener("resize", tell)</script>`,
      );
    }
    if (req.url === "/counted") {
      counted++;
      return res.end(`<title>Counted</title><p>Opened ${counted} times</p><button>Nothing</button>`);
    }
    if (req.url === "/whoami") {
      return res.end(`<title>Who</title><p id="who"></p><script>document.getElementById("who").textContent = [sessionStorage.getItem("token"), localStorage.getItem("theme"), document.cookie, location.origin].join(" | ")</script>`);
    }
    res.end(`<title>Product</title><h1>Page ${req.url}</h1><a href="/second">Second</a> <a href="${elsewhere}/by-link">Leave</a> <a target="_blank" href="${elsewhere}/by-window">Elsewhere</a> <button onclick="for (;;) {}">Hang</button>`);
  });
  origin = await listen(product);
});

after(async () => {
  await closeAllRecorders();
  for (const server of [product, other]) if (server) await new Promise<void>((resolve) => server.close(() => resolve()));
  await Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true })));
});

test("a recorded step keeps its picture, the frame before it and what the page contained", { skip }, async () => {
  const dir = await folder();
  const recorder = await Recorder.open(dir, origin);
  const first = await recorder.run(0, 0, beat("Open the product", "goto", { value: "/" }), origin);
  const second = await recorder.run(0, 1, follow("Second"), origin);
  await recorder.close();
  assert.deepEqual([first.id, first.file, first.before, first.status], [0, "0000.png", null, 200]);
  assert.deepEqual([second.id, second.file, second.url], [1, "0001.png", `${origin}/second`]);
  assert.deepEqual(second.before, { file: "0001-before.png", url: `${origin}/` });
  assert.ok(second.box && second.box.width > 0);
  assert.deepEqual((await readdir(dir)).sort(), ["0000.aria.yml", "0000.png", "0001-before.png", "0001.aria.yml", "0001.png"]);
  assert.match(await readFile(join(dir, "0001.aria.yml"), "utf8"), /heading "Page \/second"/);
});

test("a target near the end of a long page is centred as far as the page goes, and the page then follows what the action added", { skip }, async () => {
  const dir = await folder();
  const recorder = await Recorder.open(dir, origin);
  const opened = await recorder.run(0, 0, beat("Open the long page", "goto", { value: "/long" }), origin);
  const tracked = await recorder.run(0, 1, beat("Track it", "click", { find: "role", role: "button", query: "Track" }), origin);
  await recorder.close();
  assert.equal(opened.scroll, null, "opening a page scrolls nothing");
  const scroll = tracked.scroll;
  assert.ok(scroll);
  assert.equal(scroll.from, 0);
  assert.equal(scroll.aim, 1560 - 800, "the button cannot reach the middle: the page goes to its end");
  assert.equal(scroll.landed, scroll.aim);
  assert.equal(scroll.result, 1680 - 800, "the added tiles come into view, as far as the page goes");
  assert.deepEqual(scroll.before, { file: "0001-before-page.png", height: 1560 });
  assert.deepEqual(scroll.after, { file: "0001-page.png", height: 1680 });
  assert.ok(tracked.box && Math.round(tracked.box.y) === 1500 - scroll.aim, "the target's place is where the viewer sees it after the scroll");
  assert.deepEqual((await readdir(dir)).filter((name) => name.endsWith(".png")).sort(), ["0000.png", "0001-before-page.png", "0001-before.png", "0001-page.png", "0001.png"]);
});

test("a step that tries to leave the product fails with the address that was refused, and leaves no files or gap behind", { skip }, async () => {
  const dir = await folder();
  const recorder = await Recorder.open(dir, origin);
  await recorder.run(0, 0, beat("Open the product", "goto", { value: "/" }), origin);
  for (const [step, said] of [
    [follow("Leave"), /tried to go to \S+\/by-link, which is outside the product/],
    [follow("Elsewhere"), /tried to open \S+\/by-window in another window/],
    [beat("Open a page that sends the browser away", "goto", { value: "/away" }), /tried to go to \S+\/by-redirect, which is outside the product/],
    [beat("Open another service", "goto", { value: `${elsewhere}/direct` }), /Only addresses of the product/],
  ] as const) {
    await assert.rejects(recorder.run(0, 1, step, origin), (error: unknown) => {
      assert.ok(error instanceof StepError, step.text);
      assert.match(error.message, said);
      assert.equal(error.url, `${origin}/`, "the page stayed in the product");
      return true;
    });
  }
  const next = await recorder.run(0, 2, follow("Second"), origin);
  await recorder.close();
  assert.equal(next.id, 1, "failed steps take no id");
  assert.deepEqual(hits, [], "nothing reached the other service");
  assert.deepEqual((await readdir(dir)).sort(), ["0000.aria.yml", "0000.png", "0001-before.png", "0001.aria.yml", "0001.png"]);
});

test("a page whose content cannot be saved is still a good step", { skip }, async () => {
  const dir = await folder();
  await mkdir(join(dir, "0000.aria.yml"));
  const recorder = await Recorder.open(dir, origin);
  const first = await recorder.run(0, 0, beat("Open the product", "goto", { value: "/" }), origin);
  const second = await recorder.run(0, 1, follow("Second"), origin);
  await recorder.close();
  assert.deepEqual([first.id, second.id], [0, 1]);
  assert.equal(existsSync(join(dir, "0000.png")), true);
  assert.equal(existsSync(join(dir, "0001.aria.yml")), true);
});

test("an address written the way the brief has it is opened on the product as it runs now", { skip }, async () => {
  const dir = await folder();
  const recorder = await Recorder.open(dir, origin, ["http://localhost:4870"]);
  const opened = await recorder.run(0, 0, beat("Open the page the brief names", "goto", { value: "http://localhost:4870/second?tab=1" }), origin);
  await recorder.close();
  assert.equal(opened.url, `${origin}/second?tab=1`);
  assert.equal(opened.status, 200);
});

test("a viewport step lays the same page out again at that size, with touch on a phone, and its snapshot keeps the size", { skip }, async () => {
  const dir = await folder();
  const recorder = await Recorder.open(dir, origin);
  const desk = await recorder.run(0, 0, beat("Open the page", "goto", { value: "/sizes" }), origin);
  const phone = await recorder.run(0, 1, beat("Now the same page on a phone", "viewport", { value: "phone" }), origin);
  const menu = await recorder.run(0, 2, beat("Open the menu", "click", { find: "role", role: "button", query: "Menu" }), origin);
  const wide = await recorder.run(0, 3, beat("And on a wide screen", "viewport", { value: "1440x900" }), origin);
  const back = await recorder.run(0, 4, beat("Back to the desktop", "viewport", { value: "desktop" }), origin);
  await assert.rejects(recorder.run(0, 5, beat("A watch", "viewport", { value: "watch" }), origin), /"watch" is not a size RECAPP can show/);
  await recorder.close();
  assert.equal(desk.viewport, undefined, "the desktop size is the show's own size and is not repeated");
  assert.deepEqual(phone.viewport, { width: 390, height: 844 });
  assert.equal(phone.url, `${origin}/sizes`, "the page stays open");
  assert.equal(phone.box, null);
  assert.deepEqual(menu.viewport, { width: 390, height: 844 }, "the steps after it stay at that size");
  assert.deepEqual(wide.viewport, { width: 1440, height: 900 });
  assert.equal(back.viewport, undefined);
  assert.match(await readFile(join(dir, "0000.aria.yml"), "utf8"), /paragraph: 1280 mouse/);
  assert.match(await readFile(join(dir, "0001.aria.yml"), "utf8"), /paragraph: 390 touch/);
  assert.match(await readFile(join(dir, "0003.aria.yml"), "utf8"), /paragraph: 1440 mouse/);
  const picture = await readFile(join(dir, "0001.png"));
  assert.deepEqual([picture.readUInt32BE(16), picture.readUInt32BE(20)], [780, 1688], "the phone snapshot is the phone's size at twice the pixels");
});

test("sizes side by side are recorded on one page at the first size, and the other sizes open the address it is at, each at its own size", { skip }, async () => {
  const dir = await folder();
  const recorder = await Recorder.open(dir, origin);
  const early = await recorder.run(0, 0, beat("Phone, tablet and desktop side by side", "viewport", { value: "phone, tablet, desktop" }), origin);
  const opened = await recorder.run(0, 1, beat("Open the page", "goto", { value: "/sizes" }), origin);
  const menu = await recorder.run(0, 2, beat("Open the menu", "click", { find: "role", role: "button", query: "Menu" }), origin);
  const second = await recorder.run(0, 3, beat("Open the second page", "goto", { value: "/second" }), origin);
  const before = counted;
  await recorder.run(0, 4, beat("Open a page at an address with a hash", "goto", { value: "/counted#top" }), origin);
  const hashed = counted;
  await recorder.run(0, 5, beat("Press a button that changes nothing in the address", "click", { find: "role", role: "button", query: "Nothing" }), origin);
  assert.equal(hashed - before, 3, "the first size and the two others each open the page");
  assert.equal(counted - hashed, 2, "after a step that leaves the address as it is, the other sizes load it again from the server, also with a hash");
  const single = await recorder.run(0, 6, beat("Only the phone", "viewport", { value: "phone" }), origin);
  const after = await recorder.run(0, 7, beat("Open the page again", "goto", { value: "/sizes" }), origin);
  await assert.rejects(recorder.run(0, 8, beat("Four sizes", "viewport", { value: "phone, tablet, desktop, 1440x900" }), origin), /names 4 sizes: RECAPP shows at most 3 side by side/);
  await recorder.close();
  const tablet = { width: 768, height: 1024 };
  const desktop = { width: 1280, height: 800 };
  assert.deepEqual(early.viewport, { width: 390, height: 844 }, "the page the show acts in takes the first size");
  assert.deepEqual(early.side, [
    { file: "", viewport: tablet },
    { file: "", viewport: desktop },
  ], "before a page is open the other sizes have nothing to show");
  assert.deepEqual(opened.viewport, { width: 390, height: 844 });
  assert.deepEqual(opened.side, [
    { file: "0001-side1.png", viewport: tablet },
    { file: "0001-side2.png", viewport: desktop },
  ]);
  assert.match(await readFile(join(dir, "0001.aria.yml"), "utf8"), /paragraph: 390 touch/);
  const pixels = async (file: string) => {
    const picture = await readFile(join(dir, file));
    return [picture.readUInt32BE(16), picture.readUInt32BE(20)];
  };
  assert.deepEqual(await pixels("0001.png"), [780, 1688]);
  assert.deepEqual(await pixels("0001-side1.png"), [1536, 2048], "the tablet's picture is the tablet's size");
  assert.deepEqual(await pixels("0001-side2.png"), [2560, 1600], "the desktop's picture is the desktop's size");
  assert.ok(menu.box !== null, "the click happens in the first size, where the menu button is");
  assert.deepEqual(menu.side?.map((shot) => shot.file), ["0002-side1.png", "0002-side2.png"]);
  assert.equal(second.url, `${origin}/second`);
  assert.deepEqual(second.side?.map((shot) => shot.file), ["0003-side1.png", "0003-side2.png"]);
  assert.deepEqual(await pixels("0003-side2.png"), [2560, 1600]);
  assert.equal(single.side, undefined, "one size given again ends the side by side");
  assert.equal(after.side, undefined);
  assert.deepEqual(after.viewport, { width: 390, height: 844 });
  const files = await readdir(dir);
  assert.ok(!files.some((file) => file.startsWith("0006-side") || file.startsWith("0007-side")), "no pictures of other sizes after it");
});

test("a size set before the show opened a page is recorded without an address, so the blank page is not taken for one of the product's", { skip }, async () => {
  const dir = await folder();
  const recorder = await Recorder.open(dir, origin);
  const phone = await recorder.run(0, 0, beat("On a phone", "viewport", { value: "phone" }), origin);
  const opened = await recorder.run(0, 1, beat("Open the page", "goto", { value: "/sizes" }), origin);
  await recorder.close();
  assert.equal(phone.url, "");
  assert.equal(opened.url, `${origin}/sizes`);
});

test("an empty page is recorded as empty, so a later check has something to compare with", { skip }, async () => {
  const dir = await folder();
  const recorder = await Recorder.open(dir, origin);
  await recorder.run(0, 0, beat("Open an empty page", "goto", { value: "/empty" }), origin);
  await recorder.close();
  assert.equal(existsSync(join(dir, "0000.aria.yml")), true);
  assert.equal(await readFile(join(dir, "0000.aria.yml"), "utf8"), "");
});

test("a page that hangs fails its step after the limit, and the steps after it at once, without asking for a repair", { skip }, async () => {
  const dir = await folder();
  const recorder = await Recorder.open(dir, origin, [], 2500);
  await recorder.run(0, 0, beat("Open the product", "goto", { value: "/" }), origin);
  const began = Date.now();
  await assert.rejects(recorder.run(0, 1, beat("Press the button that never returns", "click", { find: "role", role: "button", query: "Hang" }), origin), (error: unknown) => {
    assert.ok(error instanceof PageHung);
    assert.ok(!(error instanceof StepError), "a hung page is not a step the copy could repair");
    assert.match(error.message, /The page stopped answering: "Press the button that never returns" was not finished after 3 s/);
    return true;
  });
  assert.ok(Date.now() - began < 8000, `gave up after ${Date.now() - began} ms`);
  const again = Date.now();
  await assert.rejects(recorder.run(0, 2, follow("Second"), origin), /stopped answering earlier in the show/);
  assert.ok(Date.now() - again < 500);
  await recorder.close();
  assert.deepEqual((await readdir(dir)).sort(), ["0000.aria.yml", "0000.png"]);
});

test("a page that redraws itself with the same content on a timer is not taken for the result of an action", { skip }, async () => {
  const dir = await folder();
  const recorder = await Recorder.open(dir, origin);
  await recorder.run(0, 0, beat("Open the busy page", "goto", { value: "/busy" }), origin);
  const typed = await recorder.run(0, 1, beat("Type a name", "fill", { find: "label", query: "Name", value: "Ann" }), origin);
  await recorder.close();
  assert.ok(typed.scroll, "the field far down the page is brought to the middle");
  assert.equal(typed.scroll.landed, typed.scroll.result, "the panel redrawn at the top does not pull the page back up");
  assert.equal(typed.scroll.after, null);
});

test("when what changed does not fit in the view together, the change next to the target is the result", { skip }, async () => {
  const dir = await folder();
  const recorder = await Recorder.open(dir, origin);
  await recorder.run(0, 0, beat("Open the far page", "goto", { value: "/far" }), origin);
  const opened = await recorder.run(0, 1, beat("Open the cell", "click", { find: "role", role: "button", query: "Open the cell" }), origin);
  await recorder.close();
  assert.ok(opened.scroll);
  assert.equal(opened.scroll.result, opened.scroll.landed, "the message under the button is in view, and the far panel does not pull the page up");
});

test("a step that sends the page to an identity provider says that the product asked for a sign-in there", { skip }, async () => {
  const dir = await folder();
  const recorder = await Recorder.open(dir, origin);
  await recorder.run(0, 0, beat("Open the login page", "goto", { value: "/login" }), origin);
  hits.length = 0;
  await assert.rejects(recorder.run(0, 1, beat("Press Login", "click", { find: "role", role: "button", query: "Login" }), origin), (error: unknown) => {
    assert.ok(error instanceof SignInNeeded);
    assert.deepEqual(error.signIn, { provider: elsewhere, page: "/login" });
    assert.equal(error.message, `The product asked for a sign-in at ${elsewhere}, so this step could not be recorded`);
    return true;
  });
  assert.deepEqual(await recorder.loginPage(), { page: "/login", form: false });
  await recorder.run(0, 1, beat("Open the account page", "goto", { value: "/account" }), origin);
  assert.deepEqual(await recorder.loginPage(), { page: "/account", form: true });
  await recorder.run(0, 2, beat("Open a page", "goto", { value: "/second" }), origin);
  assert.equal(await recorder.loginPage(), null);
  await recorder.close();
  assert.deepEqual(hits, [], "nothing reached the identity provider");
});

test("with a kept sign-in the show is recorded signed in, at the address the person signed in at", { skip }, async () => {
  const dir = await folder();
  const signedInAt = "http://localhost:39991";
  const session = { origin: signedInAt, savedAt: "2026-11-30T10:00:00.000Z", cookies: { sid: "abc" }, local: { theme: "dark" }, session: { token: "t-1" } };
  const recorder = await Recorder.open(dir, signedInAt, [origin], undefined, { session, actualUrl: origin });
  const opened = await recorder.run(0, 0, beat("Open the page that says who is signed in", "goto", { value: `${origin}/whoami` }), signedInAt);
  await recorder.close();
  assert.equal(opened.url, `${signedInAt}/whoami`);
  assert.match(await readFile(join(dir, "0000.aria.yml"), "utf8"), /t-1 \| dark \| sid=abc \| http:\/\/localhost:39991/);
});
