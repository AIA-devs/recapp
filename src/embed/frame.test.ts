import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { chromium, type Browser } from "playwright";
import type { Step } from "./protocol.js";
import { DriverFailure } from "./protocol.js";
import { noBrowser, openStage, type Stage } from "./testing.js";

const FORM = `<!doctype html><html><head><title>Request</title></head><body>
<h1>Request a cleaning</h1>
<form id="f">
  <label for="n">Your name</label><input id="n" value="Old name">
  <label for="s">Service</label><select id="s"><option value="standard">Standard cleaning</option><option value="deep">Deep cleaning</option></select>
  <button type="submit">Send request</button>
</form>
<p id="result" role="status"></p>
<a href="/about">About us</a>
<button onmouseenter="this.dataset.over = 'yes'" onmouseover="this.dataset.passed = 'yes'">Hover here</button>
<button onclick="history.pushState({}, '', '/inside?tab=2')">Go inside</button>
<button onclick="window.busy_ = setInterval(() => { document.body.dataset.tick = String(Date.now()); }, 20)">Keep busy</button>
<div id="cover" hidden style="position:fixed;inset:0;background:#fff"></div>
<script>
  const heard = [];
  const name = document.getElementById("n");
  for (const type of ["keydown", "beforeinput", "input", "change"]) name.addEventListener(type, (event) => heard.push(type + ":" + event.isTrusted));
  document.getElementById("f").addEventListener("submit", (event) => {
    event.preventDefault();
    fetch("/save", { method: "POST", body: name.value }).then((answer) => answer.text()).then((text) => {
      document.getElementById("result").textContent = "Thanks, " + text + ": " + document.getElementById("s").selectedOptions[0].textContent;
    });
  });
  window.heard_ = heard;
</script></body></html>`;

function step(text: string, action: Step["action"], extra: Partial<Step> = {}): Step {
  return { text, action, find: "", role: "", query: "", value: "", ...extra };
}

let browser: Browser;
let product: Server;
let stage: Stage;

before(async () => {
  if (noBrowser) return;
  product = createServer((req, res) => {
    if (req.url === "/save") {
      const chunks: Buffer[] = [];
      req.on("data", (chunk: Buffer) => chunks.push(chunk));
      req.on("end", () => setTimeout(() => res.end(Buffer.concat(chunks)), 150));
      return;
    }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "x-frame-options": "DENY" });
    if (req.url === "/long") {
      res.end(
        `<!doctype html><title>Long</title><style>body{margin:0}.gap{height:1500px}button{display:block;height:40px}</style><div class="gap"></div><button onclick="const tiles = document.createElement('section'); tiles.style.height = '120px'; tiles.textContent = 'Expired'; document.body.append(tiles)">Track</button><div style="height:20px"></div>`,
      );
      return;
    }
    res.end(req.url === "/about" ? "<!doctype html><title>About</title><h1>About us</h1><a href='/'>Back</a>" : FORM);
  });
  await new Promise<void>((resolve) => product.listen(0, "127.0.0.1", resolve));
  browser = await chromium.launch({ headless: true });
  stage = await openStage(`http://127.0.0.1:${(product.address() as AddressInfo).port}/`, browser);
  await stage.open("/");
});

after(async () => {
  if (noBrowser) return;
  await stage.close();
  await browser.close();
  product.closeAllConnections();
  await new Promise((resolve) => product.close(resolve));
});

test("the page in the frame says it is ready and where it is", { skip: noBrowser }, () => {
  const ready = stage.events.find((event) => event.event === "ready");
  assert.deepEqual(ready, { recapp: 1, event: "ready", url: "/", title: "Request" });
});

test("an element is found with its place on the page, and a list with its options", { skip: noBrowser }, async () => {
  const field = await stage.link.send("find", { target: { find: "label", role: "", query: "Your name" } });
  const real = await stage.frame().locator("#n").boundingBox();
  const frameBox = await stage.page.locator("#frame").boundingBox();
  assert.ok(real && frameBox);
  assert.ok(Math.abs(field.box.x - (real.x - frameBox.x)) < 1 && Math.abs(field.box.y - (real.y - frameBox.y)) < 1);
  assert.equal(field.options, null);
  const list = await stage.link.send("find", { target: { find: "label", role: "", query: "Service" } });
  assert.deepEqual(list.options, ["Standard cleaning", "Deep cleaning"]);
});

test("a field is cleared and typed into key by key, and the page takes it for real typing", { skip: noBrowser }, async () => {
  const acted = await stage.link.send("act", { step: step("Types the name", "fill", { find: "label", query: "Your name", value: "Andrei" }), pace: "show" });
  assert.equal(await stage.frame().locator("#n").inputValue(), "Andrei");
  assert.equal(acted.navigating, false);
  assert.equal(acted.quiet, true);
  const typed = stage.events.filter((event) => event.event === "typed").map((event) => (event.event === "typed" ? event.key : ""));
  assert.deepEqual(typed, ["Backspace", "A", "n", "d", "r", "e", "i"]);
  const heard = await stage.frame().evaluate(() => (window as unknown as { heard_: string[] }).heard_);
  assert.ok(heard.filter((one) => one === "input:true").length >= 7, heard.join(" "));
  assert.ok(heard.includes("change:false"));
});

test("a native list is chosen from, a button is clicked, and the answer waits for the page to go quiet", { skip: noBrowser }, async () => {
  const chosen = await stage.link.send("act", { step: step("Chooses deep cleaning", "select", { find: "label", query: "Service", value: "Deep cleaning" }), pace: "fast" });
  assert.equal(chosen.chosen, "Deep cleaning");
  assert.equal(await stage.frame().locator("#s").inputValue(), "deep");
  const sent = await stage.link.send("act", { step: step("Sends the request", "click", { find: "role", role: "button", query: "Send request" }), pace: "fast" });
  assert.equal(sent.quiet, true);
  assert.equal(await stage.frame().locator("#result").textContent(), "Thanks, Andrei: Deep cleaning");
});

test("the outline shows what the page holds now", { skip: noBrowser }, async () => {
  const seen = await stage.link.send("look", {});
  assert.equal(seen.title, "Request");
  assert.deepEqual(seen.viewport, { width: 1280, height: 800 });
  assert.match(seen.aria, /- heading "Request a cleaning" \[level=1\]/);
  assert.match(seen.aria, /- textbox "Your name": Andrei/);
  assert.match(seen.aria, /- combobox "Service": Deep cleaning \[options: Standard cleaning \| Deep cleaning\]/);
  assert.match(seen.aria, /- status\n\s+- text: Thanks, Andrei: Deep cleaning/);
});

test("a step that changes the window's size is left to the stage; in the page it only waits until the page is quiet", { skip: noBrowser }, async () => {
  const resized = await stage.link.send("act", { step: step("Makes the window as small as a phone", "viewport", { value: "phone" }), pace: "show" });
  assert.deepEqual(resized, { box: null, quiet: true, navigating: false, chosen: null, url: "/", title: "Request" });
  assert.equal(await stage.frame().locator("#n").inputValue(), "Andrei", "nothing on the page was touched");
});

test("pressing Enter in a field sends its form", { skip: noBrowser }, async () => {
  await stage.link.send("act", { step: step("Types another name", "fill", { find: "label", query: "Your name", value: "Nastya" }), pace: "fast" });
  await stage.link.send("act", { step: step("Presses Enter", "press", { value: "Enter" }), pace: "fast" });
  assert.equal(await stage.frame().locator("#result").textContent(), "Thanks, Nastya: Deep cleaning");
});

test("what cannot be found or reached is refused with a reason", { skip: noBrowser }, async () => {
  await assert.rejects(stage.link.send("act", { step: step("Clicks nothing", "click", { find: "role", role: "button", query: "No such button" }), pace: "fast" }), (error: unknown) => error instanceof DriverFailure && error.code === "not-found");
  await stage.frame().evaluate(() => document.getElementById("cover")?.removeAttribute("hidden"));
  await assert.rejects(stage.link.send("act", { step: step("Clicks under a cover", "click", { find: "role", role: "button", query: "Send request" }), pace: "fast" }), (error: unknown) => error instanceof DriverFailure && error.code === "covered");
  await stage.frame().evaluate(() => document.getElementById("cover")?.setAttribute("hidden", ""));
  await assert.rejects(stage.link.send("act", { step: step("Leaves the product", "goto", { value: "https://example.test/" }), pace: "fast" }), (error: unknown) => error instanceof DriverFailure && error.code === "outside-product");
});

test("hovering tells the page's own listeners, and a move inside the page is reported", { skip: noBrowser }, async () => {
  const hovered = await stage.link.send("act", { step: step("Points at the button", "hover", { find: "role", role: "button", query: "Hover here" }), pace: "show" });
  assert.ok(hovered.box && hovered.box.width > 0);
  assert.deepEqual(await stage.frame().getByRole("button", { name: "Hover here" }).evaluate((el) => [(el as HTMLElement).dataset.over, (el as HTMLElement).dataset.passed]), ["yes", "yes"]);
  const moved = stage.next("moved");
  const inside = await stage.link.send("act", { step: step("Goes inside", "click", { find: "role", role: "button", query: "Go inside" }), pace: "fast" });
  assert.equal(inside.navigating, false);
  assert.equal(inside.url, "/inside?tab=2");
  assert.deepEqual(await moved, { recapp: 1, event: "moved", url: "/inside?tab=2", title: "Request" });
});

test("a page that keeps changing is reported as not quiet, and as quiet once it stops", { skip: noBrowser }, async () => {
  assert.deepEqual(await stage.link.send("quiet", { limitMs: 1000 }), { quiet: true });
  const busy = await stage.link.send("act", { step: step("Starts the ticking", "click", { find: "role", role: "button", query: "Keep busy" }), pace: "fast" });
  assert.equal(busy.quiet, false);
  assert.deepEqual(await stage.link.send("quiet", { limitMs: 300 }), { quiet: false });
  await stage.frame().evaluate(() => clearInterval((window as unknown as { busy_: number }).busy_));
  assert.deepEqual(await stage.link.send("quiet", { limitMs: 1000 }), { quiet: true });
});

test("Tab moves to the next field and typed keys go where the focus is", { skip: noBrowser }, async () => {
  await stage.link.send("act", { step: step("Clicks the name", "click", { find: "label", query: "Your name" }), pace: "fast" });
  assert.equal(await stage.frame().evaluate(() => document.activeElement?.id), "n");
  await stage.link.send("act", { step: step("Presses Tab", "press", { value: "Tab" }), pace: "fast" });
  assert.equal(await stage.frame().evaluate(() => document.activeElement?.id), "s");
  await stage.link.send("act", { step: step("Presses the arrow up", "press", { value: "ArrowUp" }), pace: "fast" });
  assert.equal(await stage.frame().locator("#s").inputValue(), "standard");
  await stage.link.send("act", { step: step("Presses Shift and Tab", "press", { value: "Shift+Tab" }), pace: "fast" });
  await stage.link.send("act", { step: step("Presses a letter", "press", { value: "a" }), pace: "fast" });
  await stage.link.send("act", { step: step("Presses Backspace", "press", { value: "Backspace" }), pace: "fast" });
  await stage.link.send("act", { step: step("Presses a sign", "press", { value: "!" }), pace: "fast" });
  assert.equal(await stage.frame().locator("#n").inputValue(), "Nastya!");
  await stage.link.send("act", { step: step("Presses Backspace", "press", { value: "Backspace" }), pace: "fast" });
});

test("the viewer's own input goes straight to the page and is reported", { skip: noBrowser }, async () => {
  const told = stage.next("viewer");
  const box = await stage.frame().locator("#n").boundingBox();
  assert.ok(box);
  await stage.page.mouse.click(box.x + box.width - 5, box.y + box.height / 2);
  await stage.page.keyboard.type("!");
  assert.deepEqual(await told, { recapp: 1, event: "viewer", input: "pointer" });
  assert.equal(await stage.frame().locator("#n").inputValue(), "Nastya!");
});

test("following a link ends the action as a navigation and the next page reports itself", { skip: noBrowser }, async () => {
  const ready = stage.next("ready");
  const acted = await stage.link.send("act", { step: step("Opens the page about us", "click", { find: "role", role: "link", query: "About us" }), pace: "fast" });
  assert.equal(acted.navigating, true);
  assert.deepEqual(await ready, { recapp: 1, event: "ready", url: "/about", title: "About" });
});

test("the page is reloaded at an address inside the product, also one written with the product's own port", { skip: noBrowser }, async () => {
  let ready = stage.next("ready");
  assert.deepEqual(await stage.link.send("reload", { url: "http://localhost:4999/?fresh=1#request" }), { navigating: true });
  assert.deepEqual(await ready, { recapp: 1, event: "ready", url: "/?fresh=1#request", title: "Request" });
  assert.equal(await stage.frame().locator("#n").inputValue(), "Old name");
  ready = stage.next("ready");
  await stage.link.send("act", { step: step("Opens the page about us", "goto", { value: "/about" }), pace: "fast" });
  assert.equal((await ready).event, "ready");
  assert.match(stage.frame().url(), /\/about$/);
});

test("the page is handed over as markup that shows what was typed and chosen", { skip: noBrowser }, async () => {
  const ready = stage.next("ready");
  await stage.link.send("reload", { url: "/" });
  await ready;
  await stage.link.send("act", { step: step("Types the name", "fill", { find: "label", query: "Your name", value: "Vanya" }), pace: "fast" });
  await stage.link.send("act", { step: step("Chooses deep cleaning", "select", { find: "label", query: "Service", value: "deep" }), pace: "fast" });
  const page = await stage.link.send("serialize", {});
  assert.match(page.html, /<base href="http:\/\/localhost:\d+\/">/);
  assert.match(page.html, /<input id="n" value="Vanya"/);
  assert.match(page.html, /<option value="deep" selected="">/);
  assert.doesNotMatch(page.html, /<script/);
});

test("the page in the frame cannot read the stage", { skip: noBrowser }, async () => {
  const refused = await stage.frame().evaluate(() => {
    try {
      return String(window.parent.document.title);
    } catch (error) {
      return (error as Error).name;
    }
  });
  assert.equal(refused, "SecurityError");
});

test("in step with the show, the target glides to the middle as far as the page goes, and the page then glides to what the action added", { skip: noBrowser }, async () => {
  const ready = stage.next("ready");
  await stage.link.send("reload", { url: "/long" });
  await ready;
  const track = step("Tracks it", "click", { find: "role", role: "button", query: "Track" });
  const scrolled = () => stage.frame().evaluate(() => window.scrollY);
  const started = Date.now();
  const found = await stage.link.send("find", { target: track, centreMs: 400 });
  assert.ok(Date.now() - started >= 350, "the page glides rather than jumps");
  assert.equal(await scrolled(), 760);
  assert.equal(Math.round(found.box.y), 1500 - 760, "the place is where the element is after the scroll");
  await stage.link.send("act", { step: track, pace: "show", result: { afterMs: 0, durationMs: 300 } });
  await stage.frame().waitForFunction(() => window.scrollY === 880, null, { timeout: 3000 });
  await stage.link.send("act", { step: track, pace: "fast" });
  await new Promise((resolve) => setTimeout(resolve, 400));
  assert.equal(await scrolled(), 880, "without a plan for the result the page stays where it is");
});

test("the page keeps how it looked just before the viewer's first touch, so giving it back can tell whether the viewer changed anything", { skip: noBrowser }, async () => {
  const ready = stage.next("ready");
  await stage.link.send("reload", { url: "/" });
  await ready;
  await stage.link.send("act", { step: step("Types the name", "fill", { find: "label", query: "Your name", value: "Vanya" }), pace: "fast" });
  const untouched = await stage.link.send("touched", {});
  assert.equal(untouched.before, null);
  assert.match(untouched.now, /^\/\n/);

  await stage.frame().locator("h1").click();
  const looked = await stage.link.send("touched", {});
  assert.ok(looked.before !== null);
  assert.equal(looked.before, looked.now, "a click on the heading changes nothing");
  assert.equal((await stage.link.send("touched", {})).before, null, "asking forgets the touch");

  await stage.frame().locator("#n").click();
  await stage.frame().locator("#n").press("End");
  await stage.frame().locator("#n").pressSequentially("!");
  const typed = await stage.link.send("touched", {});
  assert.ok(typed.before !== null && typed.before !== typed.now, "typing into the field is a change");

  await stage.frame().locator("h1").click();
  await stage.link.send("act", { step: step("Types the name", "fill", { find: "label", query: "Your name", value: "Vanya" }), pace: "fast" });
  assert.equal((await stage.link.send("touched", {})).before, null, "the show acting starts again from no touch");
});
