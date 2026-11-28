import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { after, before, test } from "node:test";
import { chromium, type Browser, type Locator, type Page } from "playwright";
import { freePort } from "../../app.js";
import { ROOT } from "../../e2e/paths.js";
import type { Beat } from "../../presentation.js";
import { embedProxies } from "../index.js";
import { PROTOCOL, type Acted, type Answer, type Step, type Target } from "../protocol.js";
import type { EmbedProxy } from "../proxy.js";
import { noBrowser } from "../testing.js";
import type { DriverHandle } from "./page.js";

type Role = Parameters<Page["getByRole"]>[0];
type Driven = { __recappDriver: DriverHandle };

const ROLES = ["button", "link", "heading", "textbox", "searchbox", "combobox", "checkbox", "radio", "listitem", "list", "img", "navigation", "main", "banner", "contentinfo", "region", "form", "status", "alert", "article", "figure", "option", "group", "table", "row", "cell", "columnheader", "paragraph", "listbox", "spinbutton", "slider"];

const TRICKY = `<!doctype html><html><head><title>Orders</title></head><body>
<header><a href="/">Shop</a><nav aria-label="Main"><a href="/a">Orders</a> <a href="/b">Order history</a> <a>Not a link</a></nav></header>
<main>
<h1>Orders</h1>
<button aria-label="Close dialog">×</button>
<button><svg aria-hidden="true" width="8" height="8"><title>icon</title></svg> Save <b>draft</b></button>
<button style="display:none">Save</button>
<button hidden>Hidden save</button>
<div role="button" tabindex="0">Custom save</div>
<div aria-hidden="true"><button>Ghost</button></div>
<span style="visibility:hidden"><button>Unseen</button> Invisible text</span>
<button disabled>Disabled button</button>
<input type="submit" value="Send order">
<input type="button" value="Cancel order">
<input type="reset">
<form aria-label="Checkout">
<label>Email <input type="email" placeholder="you@example.com"></label>
<label for="pw">Password</label><input id="pw" type="password">
<span id="lb">Delivery date</span><input aria-labelledby="lb" type="date">
<input aria-label="Search orders" type="search" placeholder="Search">
<input type="checkbox" id="c"><label for="c">Gift wrap</label>
<label><input type="radio" name="r"> Standard delivery</label>
<label><input type="radio" name="r"> Express delivery</label>
<select aria-label="Country"><option>Belarus</option><option>Poland</option></select>
<select multiple aria-label="Extras"><option>Card</option><option>Ribbon</option></select>
<input type="number" aria-label="Quantity" value="1"><input type="range" aria-label="Tip">
<textarea placeholder="Comment for the courier"></textarea>
<input title="Promo code">
<fieldset><legend>Payment</legend><label>Card number <input></label></fieldset>
</form>
<img src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" alt="Order map" width="20" height="20"><img src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" alt="" width="20" height="20">
<table><caption>Past orders</caption><tr><th>Item</th><th>Price</th></tr><tr><td>Tea</td><td>$4</td></tr></table>
<ul><li>First order</li><li>Second <em>order</em></li></ul>
<p>Total: <strong>$12</strong> for 3 items</p>
<p>total price</p>
<p>Save   your
 order</p>
<section aria-label="Summary"><h2>Summary</h2><article><header>Inside an article</header><footer>Article footer</footer></article></section>
<section><h2>A region without a name</h2></section>
<a href="/x" title="Open settings"><svg width="8" height="8"></svg></a>
<div role="alert">Order saved</div><p role="status">3 items</p><output>Ready</output>
<h3 role="presentation">Not a heading</h3>
<div role="heading" aria-level="2">A heading made of a div</div>
<details><summary>More options</summary><p>Text inside details</p></details>
<details open><summary>Open options</summary><p>Shown text</p></details>
<div style="display:contents"><button>Inside contents</button></div>
<button><span>Nested</span> <span>label</span></button>
<a href="/y"><img src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" alt="Logo link" width="20" height="20"></a>
<button aria-labelledby="lb pw-note">Ignored text</button><span id="pw-note">note</span>
<progress value="1" max="3" aria-label="Order progress"></progress>
</main>
<footer>© Shop</footer>
</body></html>`;

function locatorOf(page: Page, target: Target): Locator {
  switch (target.find) {
    case "role":
      return page.getByRole(target.role as Role, { name: target.query });
    case "label":
      return page.getByLabel(target.query);
    case "text":
      return page.getByText(target.query);
    case "placeholder":
      return page.getByPlaceholder(target.query);
    default:
      return page.locator(target.query);
  }
}

interface Compared {
  found: boolean;
  different: string | null;
}

async function compare(page: Page, target: Target): Promise<Compared> {
  return locatorOf(page, target).evaluateAll((found, wanted) => {
    const describe = (el: Element | null): string => (el ? `<${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ""}> ${(el.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 40)}` : "nothing");
    const theirs = found[0] ?? null;
    const mine = (window as unknown as Driven).__recappDriver.locate(wanted);
    return { found: theirs !== null, different: mine === theirs ? null : `${wanted.find} ${wanted.role} "${wanted.query}": Playwright finds ${describe(theirs)}, the driver finds ${describe(mine)}` };
  }, target);
}

async function difference(page: Page, target: Target): Promise<string | null> {
  return (await compare(page, target)).different;
}

async function targetsOn(page: Page): Promise<Target[]> {
  const fromPage = await page.evaluate(() => {
    const norm = (text: string | null): string => (text ?? "").replace(/\s+/g, " ").trim();
    const targets: { find: string; role: string; query: string }[] = [];
    const names = new Set<string>();
    const add = (find: string, query: string): void => {
      if (query !== "") targets.push({ find, role: "", query });
    };
    const variants = (text: string): string[] => [text, text.split(" ")[0] ?? "", text.toUpperCase(), text.slice(0, Math.max(3, Math.floor(text.length / 2)))];
    for (const label of document.querySelectorAll("label, legend, caption")) {
      for (const one of variants(norm(label.textContent))) add("label", one);
      names.add(norm(label.textContent));
    }
    for (const el of document.querySelectorAll("[aria-label]")) {
      add("label", norm(el.getAttribute("aria-label")));
      names.add(norm(el.getAttribute("aria-label")));
    }
    for (const el of document.querySelectorAll("[placeholder]")) for (const one of variants(norm(el.getAttribute("placeholder")))) add("placeholder", one);
    for (const el of document.querySelectorAll("body *")) {
      if (/^(script|style)$/i.test(el.tagName)) continue;
      const own = norm([...el.childNodes].filter((node) => node.nodeType === Node.TEXT_NODE).map((node) => node.textContent).join(" "));
      if (own !== "" && own.length <= 80) for (const one of variants(own)) add("text", one);
      const whole = norm(el.textContent);
      if (whole !== "" && whole.length <= 60) {
        add("text", whole);
        if (/^(button|a|h[1-6]|summary|option|li|th|td|legend)$/i.test(el.tagName) || el.hasAttribute("role")) names.add(whole);
      }
      for (const name of ["title", "alt", "value"]) if (el.getAttribute(name)) names.add(norm(el.getAttribute(name)));
      if (el.id) add("css", `#${CSS.escape(el.id)}`);
    }
    for (const query of ["button", "input", "a[href]", "select", "form *", "li:nth-child(2)", ".nothing-has-this-class"]) add("css", query);
    return { targets, names: [...names].filter((name) => name !== "") };
  });
  const targets = fromPage.targets as Target[];
  const names = new Set(fromPage.names);
  for (const line of (await page.locator("body").ariaSnapshot()).split("\n")) {
    const named = /^\s*- ([a-z]+) "([^"\\]+)"/.exec(line);
    if (named?.[2]) names.add(named[2]);
  }
  for (const name of names) {
    for (const find of ["text", "label", "placeholder"] as const) targets.push({ find, role: "", query: name });
    for (const role of ROLES) {
      targets.push({ find: "role", role, query: name });
      targets.push({ find: "role", role, query: name.split(" ")[0] ?? name });
    }
  }
  const seen = new Set<string>();
  return targets.filter((target) => {
    const key = `${target.find}|${target.role}|${target.query}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const AT_ONCE = 250;

async function differences(page: Page): Promise<{ compared: number; found: number; different: string[] }> {
  const targets = await targetsOn(page);
  const different: string[] = [];
  let found = 0;
  for (let start = 0; start < targets.length; start += AT_ONCE) {
    const results = await Promise.all(targets.slice(start, start + AT_ONCE).map((target) => compare(page, target)));
    for (const result of results) {
      if (result.found) found += 1;
      if (result.different) different.push(result.different);
    }
  }
  return { compared: targets.length, found, different };
}

async function drive(page: Page, step: Step): Promise<Acted | "navigated"> {
  const loaded = page.waitForEvent("load", { timeout: 10_000 }).catch(() => null);
  const answer = await page
    .evaluate(([command]) => (window as unknown as Driven).__recappDriver.command(command as never) as Promise<Answer<"act">>, [{ recapp: PROTOCOL, id: 1, type: "act", step, pace: "fast" }])
    .catch((error: unknown) => {
      if (/context was destroyed|navigation/i.test(String(error))) return null;
      throw error;
    });
  if (answer === null) {
    await loaded;
    return "navigated";
  }
  if (!answer.ok) throw new Error(`${step.text}: ${answer.code}, ${answer.error}`);
  const acted = answer.result as Acted;
  if (acted.navigating) {
    await loaded;
    return "navigated";
  }
  return acted;
}

interface Product {
  dir: string;
  server: ChildProcess;
  proxy: EmbedProxy;
  origin: string;
}

const products: Product[] = [];
let browser: Browser;
let tricky: Server;
let trickyProxy: EmbedProxy;
const allow = { viewer: () => ({ allowed: true }) as const };

async function startProduct(source: string): Promise<Product> {
  const dir = await mkdtemp(join(tmpdir(), "recapp-driver-product-"));
  await cp(source, dir, { recursive: true, filter: (path) => basename(path) !== "data" });
  const port = await freePort();
  const server = spawn("node", ["server.js"], { cwd: dir, env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" }, stdio: "ignore" });
  const began = Date.now();
  for (;;) {
    const up = await fetch(`http://127.0.0.1:${port}/`).then(
      () => true,
      () => false,
    );
    if (up) break;
    if (Date.now() - began > 10_000) throw new Error(`The product in ${source} did not start`);
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
  const proxy = await embedProxies({ gate: allow, host: "127.0.0.1", port: 4821 })(`http://127.0.0.1:${port}/`, () => {});
  const product = { dir, server, proxy, origin: `http://localhost:${proxy.port}` };
  products.push(product);
  return product;
}

async function showOf(name: string): Promise<Beat[]> {
  const show = JSON.parse(await readFile(join(ROOT, "demo", "built", `${name}.show.json`), "utf8")) as { beats: Beat[] };
  return show.beats;
}

async function open(origin: string, path = "/"): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto(origin + path, { waitUntil: "load" });
  await page.waitForLoadState("networkidle");
  return page;
}

async function playShow(product: Product, beats: Beat[], whenMissing: "fail" | "agree"): Promise<{ compared: number; acted: number; different: string[] }> {
  const page = await open(product.origin);
  const different: string[] = [];
  let compared = 0;
  let acted = 0;
  try {
    for (const beat of beats) {
      if (beat.action === "goto" || beat.action === "press") {
        await drive(page, beat);
        await page.waitForLoadState("networkidle");
        acted += 1;
        continue;
      }
      const theirs = locatorOf(page, beat).first();
      const visible = await theirs.waitFor({ state: "visible", timeout: whenMissing === "fail" ? 4000 : 300 }).then(
        () => true,
        () => false,
      );
      const found = await difference(page, beat);
      compared += 1;
      if (found) different.push(found);
      if (!visible) {
        if (whenMissing === "fail") different.push(`Playwright does not see the target of "${beat.text}"`);
        continue;
      }
      await drive(page, beat);
      acted += 1;
      if (beat.action === "fill") assert.equal(await locatorOf(page, beat).first().inputValue(), beat.value, beat.text);
      if (beat.action === "select") {
        const chosen = await locatorOf(page, beat).first().evaluate((el) => {
          const option = (el as HTMLSelectElement).selectedOptions[0];
          return [option?.value ?? "", (option?.textContent ?? "").trim()];
        });
        assert.ok(chosen.includes(beat.value), `${beat.text}: ${chosen.join(" / ")}`);
      }
      await page.waitForLoadState("networkidle");
    }
    const sweep = await differences(page);
    return { compared: compared + sweep.compared, acted, different: [...different, ...sweep.different] };
  } finally {
    await page.context().close();
  }
}

before(async () => {
  if (noBrowser) return;
  browser = await chromium.launch({ headless: true });
  tricky = createServer((_req, res) => {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(TRICKY);
  });
  await new Promise<void>((resolve) => tricky.listen(0, "127.0.0.1", resolve));
  trickyProxy = await embedProxies({ gate: allow, host: "127.0.0.1", port: 4821 })(`http://127.0.0.1:${(tricky.address() as AddressInfo).port}/`, () => {});
});

after(async () => {
  if (noBrowser) return;
  await browser.close();
  await trickyProxy.close();
  tricky.closeAllConnections();
  await new Promise((resolve) => tricky.close(resolve));
  for (const product of products) {
    product.server.kill();
    await product.proxy.close();
    await rm(product.dir, { recursive: true, force: true });
  }
});

test("on a page of hard cases the driver finds what Playwright finds, by every way of finding", { skip: noBrowser }, async () => {
  const page = await open(`http://localhost:${trickyProxy.port}`);
  const result = await differences(page);
  if (process.env.RECAPP_LOCATOR_STATS) console.log(`hard cases: ${result.compared} compared, ${result.found} found by Playwright`);
  await page.context().close();
  assert.ok(result.compared > 1500, `only ${result.compared} targets were compared`);
  assert.ok(result.found > 250, `Playwright found only ${result.found} of them`);
  assert.deepEqual(result.different, []);
});

test("on the idea board as it is before its thread, the driver finds what Playwright finds", { skip: noBrowser }, async () => {
  const product = await startProduct(join(ROOT, "demo", "app"));
  const page = await open(product.origin);
  const first = await differences(page);
  await page.context().close();
  assert.ok(first.compared > 300 && first.found > 60, `${first.compared} targets were compared and Playwright found ${first.found}`);
  assert.deepEqual(first.different, []);
  const played = await playShow(product, await showOf("idea-board"), "agree");
  assert.deepEqual(played.different, []);
  assert.ok(played.acted >= 3, `only ${played.acted} steps of the show exist on the board before its thread`);
});

test("a real show of the idea board runs through the driver, each step on the element Playwright finds", { skip: noBrowser }, async () => {
  const product = await startProduct(join(ROOT, "demo", "built", "idea-board"));
  const beats = await showOf("idea-board");
  const played = await playShow(product, beats, "fail");
  assert.deepEqual(played.different, []);
  assert.equal(played.acted, beats.length);
  const page = await open(product.origin);
  assert.equal(await page.getByRole("button", { name: "Take back your vote for Demo idea" }).count(), 0, "votes belong to the visitor who gave them");
  assert.ok((await page.getByText("Demo idea").count()) > 0, "the idea the show posted is on the board");
  await page.context().close();
});

test("on the landing page as it is before its thread, the driver finds what Playwright finds", { skip: noBrowser }, async () => {
  const product = await startProduct(join(ROOT, "demo", "landing"));
  const page = await open(product.origin);
  const result = await differences(page);
  await page.context().close();
  assert.ok(result.compared > 300 && result.found > 60, `${result.compared} targets were compared and Playwright found ${result.found}`);
  assert.deepEqual(result.different, []);
});

test("a real show of the landing page runs through the driver, each step on the element Playwright finds", { skip: noBrowser }, async () => {
  const product = await startProduct(join(ROOT, "demo", "built", "landing"));
  const beats = await showOf("landing");
  const played = await playShow(product, beats, "fail");
  assert.deepEqual(played.different, []);
  assert.equal(played.acted, beats.length);
  const page = await open(product.origin, "/requests");
  const listed = await page.locator("body").innerText();
  assert.match(listed, /Ann/);
  assert.match(listed, /Bob/);
  await page.context().close();
});
