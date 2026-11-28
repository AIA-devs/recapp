import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { chromium, type Browser, type Locator, type Page } from "playwright";
import { ROOT } from "../../e2e/paths.js";
import type { Beat } from "../../presentation.js";
import { embedProxies } from "../index.js";
import { PROTOCOL, type Acted, type Answer, type Step, type Target } from "../protocol.js";
import type { EmbedProxy } from "../proxy.js";
import { noBrowser, startProduct, type StartedProduct } from "../testing.js";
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

const place = (x: number, y: number, width = 160, height = 40): string => `position:absolute;left:${x}px;top:${y}px;width:${width}px;height:${height}px`;

const SCROLLING = `<!doctype html><html><head><title>Scrolling</title><style>body{margin:0;position:relative;width:2600px;height:3200px}button{box-sizing:border-box}</style></head><body>
<button style="${place(20, 20)}">At the top</button>
<button style="${place(560, 380)}">In the middle</button>
<button style="${place(400, 780, 160, 60)}">Cut at the bottom</button>
<button style="${place(1240, 200, 120, 40)}">Cut at the right</button>
<button style="${place(300, 2100)}">Far below</button>
<button style="${place(2100, 120)}">Far to the right</button>
<button style="${place(2200, 2900)}">Far in the corner</button>
<button style="${place(600, 1000, 300, 1300)}">Taller than the screen</button>
<div style="${place(40, 300, 300, 150)};overflow:auto;border:4px solid #888"><div style="position:relative;height:900px;width:700px">
  <button style="${place(10, 10)}">Inside and seen</button>
  <button style="${place(10, 130, 160, 40)}">Inside and cut</button>
  <button style="${place(10, 600)}">Inside and hidden</button>
  <button style="${place(500, 40)}">Inside to the right</button>
</div></div>
<div style="${place(100, 2600, 300, 150)};overflow:auto"><div style="position:relative;height:900px">
  <button style="${place(10, 700)}">Deep and hidden</button>
</div></div>
</body></html>`;

type Scrolled = [number, number, number][];

async function scrolledOf(page: Page): Promise<Scrolled> {
  return page.evaluate(() => {
    const out: [number, number, number][] = [[-1, Math.round(scrollX), Math.round(scrollY)]];
    [...document.querySelectorAll("body *")].forEach((el, index) => {
      if (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1) out.push([index, Math.round(el.scrollLeft), Math.round(el.scrollTop)]);
    });
    return out;
  });
}

async function scrollTo(page: Page, state: Scrolled): Promise<void> {
  await page.evaluate((wanted) => {
    const all = [...document.querySelectorAll("body *")];
    for (const [index, left, top] of wanted) {
      if (index === -1) window.scrollTo({ left, top, behavior: "instant" });
      else all[index]?.scrollTo({ left, top, behavior: "instant" });
    }
  }, state);
}

function sameScroll(one: Scrolled, other: Scrolled): boolean {
  return one.length === other.length && one.every((entry, at) => entry[0] === other[at]?.[0] && Math.abs(entry[1] - (other[at]?.[1] ?? 0)) <= 1 && Math.abs(entry[2] - (other[at]?.[2] ?? 0)) <= 1);
}

function findOn(page: Page, target: Target): Promise<Answer<"find">> {
  return page.evaluate(([command]) => (window as unknown as Driven).__recappDriver.command(command as never) as Promise<Answer<"find">>, [{ recapp: PROTOCOL, id: 1, type: "find", target }]);
}

async function misplaced(page: Page, target: Target): Promise<string | null> {
  return locatorOf(page, target)
    .first()
    .evaluate((el) => {
      const problems: string[] = [];
      const check = (name: string, start: number, size: number, from: number, length: number, at: number, max: number): void => {
        const edge = length * 0.2;
        if (start >= from + edge - 1 && start + size <= from + length - edge + 1) return;
        const off = start + size / 2 - (from + length / 2);
        if (Math.abs(off) <= 2 || (off > 0 && at >= max - 1) || (off < 0 && at <= 1)) return;
        problems.push(`${name} it is ${Math.round(off)} px from the middle, scrolled to ${Math.round(at)} of ${Math.round(max)}`);
      };
      const rect = el.getBoundingClientRect();
      const root = document.scrollingElement ?? document.documentElement;
      check("across the page", rect.left, rect.width, 0, root.clientWidth, scrollX, root.scrollWidth - root.clientWidth);
      check("down the page", rect.top, rect.height, 0, root.clientHeight, scrollY, root.scrollHeight - root.clientHeight);
      for (let box = el.parentElement; box && box !== document.body; box = box.parentElement) {
        if (!/^(auto|scroll|hidden)$/.test(getComputedStyle(box).overflowY)) continue;
        const around = box.getBoundingClientRect();
        check("across its box", rect.left, rect.width, around.left + box.clientLeft, box.clientWidth, box.scrollLeft, box.scrollWidth - box.clientWidth);
        check("down its box", rect.top, rect.height, around.top + box.clientTop, box.clientHeight, box.scrollTop, box.scrollHeight - box.clientHeight);
      }
      return problems.length === 0 ? null : `"${(el.textContent ?? "").trim().slice(0, 40)}": ${problems.join("; ")}`;
    });
}

async function placement(page: Page, target: Target): Promise<string | null> {
  const answer = await findOn(page, target);
  if (!answer.ok) return `${target.query}: the driver did not find it, ${answer.error}`;
  const placed = await scrolledOf(page);
  const again = await findOn(page, target);
  if (!again.ok || !sameScroll(placed, await scrolledOf(page))) return `"${target.query}": a second search for it moved the page again`;
  return misplaced(page, target);
}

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
  started: StartedProduct;
  proxy: EmbedProxy;
  origin: string;
}

const products: Product[] = [];
let browser: Browser;
let tricky: Server;
let trickyProxy: EmbedProxy;
const allow = { viewer: () => ({ allowed: true }) as const };

async function start(source: string): Promise<Product> {
  const started = await startProduct(source);
  const proxy = await embedProxies({ gate: allow, host: "127.0.0.1", port: 4821 })(started.url, () => {});
  const product = { started, proxy, origin: `http://localhost:${proxy.port}` };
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
      const scrolled = await placement(page, beat);
      if (scrolled) different.push(scrolled);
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
  tricky = createServer((req, res) => {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(req.url === "/scrolling" ? SCROLLING : TRICKY);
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
    await product.proxy.close();
    await product.started.stop();
  }
});

test("on a page of hard cases the driver finds what Playwright finds, by every way of finding", { skip: noBrowser }, async () => {
  const page = await open(`http://localhost:${trickyProxy.port}`);
  const result = await differences(page);
  await page.context().close();
  assert.ok(result.compared > 1500, `only ${result.compared} targets were compared`);
  assert.ok(result.found > 250, `Playwright found only ${result.found} of them`);
  assert.deepEqual(result.different, []);
});

test("a target is scrolled to only when it is outside the middle 60% of what is seen, and then to the middle as far as the page goes", { skip: noBrowser }, async () => {
  const page = await open(`http://localhost:${trickyProxy.port}`, "/scrolling");
  const names = await page.getByRole("button").allTextContents();
  assert.equal(names.length, 13);
  const starts: Scrolled[] = [[[-1, 0, 0]], [[-1, 300, 900]], [[-1, 1400, 2400]]];
  const problems: string[] = [];
  let stayed = 0;
  for (const start of starts) {
    for (const name of names) {
      await scrollTo(page, [...start, ...(await scrolledOf(page)).slice(1).map((entry): [number, number, number] => [entry[0], 0, 0])]);
      const before = await scrolledOf(page);
      const step: Step = { text: `Points at ${name}`, action: "hover", find: "role", role: "button", query: name, value: "" };
      await drive(page, step);
      const placed = await scrolledOf(page);
      const wrong = await misplaced(page, step);
      if (wrong) problems.push(`from ${JSON.stringify(before)}: ${wrong}`);
      await drive(page, step);
      if (!sameScroll(placed, await scrolledOf(page))) problems.push(`"${name}" from ${JSON.stringify(before)}: pointed at again, the page moved again`);
      if (sameScroll(before, placed)) stayed += 1;
      if (start === starts[0] && name === "In the middle" && !sameScroll(before, placed)) problems.push(`"${name}" is in the middle of what is seen, but the page moved to ${JSON.stringify(placed)}`);
    }
  }
  await page.context().close();
  assert.deepEqual(problems, []);
  assert.ok(stayed >= 3, `the page stayed where it was for only ${stayed} targets`);
});

test("a far target is scrolled to in several smooth moves with pauses, and without the show's pace at once", { skip: noBrowser }, async () => {
  const page = await open(`http://localhost:${trickyProxy.port}`, "/scrolling");
  type Watched = { scrolls_: [number, number][] };
  await page.evaluate(() => {
    const scrolls: [number, number][] = [];
    (window as unknown as Watched).scrolls_ = scrolls;
    addEventListener("scroll", () => scrolls.push([performance.now(), scrollY]), { passive: true });
  });
  const target: Target = { find: "role", role: "button", query: "Far below" };
  const started = Date.now();
  const answer = await findOn(page, target);
  const took = Date.now() - started;
  assert.ok(answer.ok, answer.ok ? "" : answer.error);
  const scrolls = await page.evaluate(() => (window as unknown as Watched).scrolls_);
  const height = await page.evaluate(() => document.documentElement.clientHeight);
  const pauses = scrolls.slice(1).filter(([at], index) => at - (scrolls[index]?.[0] ?? at) >= 120).length;
  const steps = scrolls.map(([, y], index) => y - (scrolls[index - 1]?.[1] ?? 0));
  assert.ok(scrolls.length >= 12, `the page scrolled in only ${scrolls.length} frames`);
  assert.ok(pauses >= 2, `the scroll paused only ${pauses} times`);
  assert.ok(Math.max(...steps) < height * 0.2, `one frame jumped ${Math.max(...steps)} px`);
  assert.ok(steps.every((step) => step >= 0), "the page only went down");
  assert.ok(took >= 600 && took <= 4000, `the scroll took ${took} ms`);
  assert.ok(Math.abs(answer.result.box.y + answer.result.box.height / 2 - height / 2) <= 2, `the box found is at ${JSON.stringify(answer.result.box)}, not in the middle`);
  assert.equal(await misplaced(page, target), null);
  const smoothly = await scrolledOf(page);
  await scrollTo(page, [[-1, 0, 0]]);
  const fastStarted = Date.now();
  await drive(page, { text: "Points at Far below", action: "hover", ...target, value: "" });
  assert.ok(Date.now() - fastStarted < 500, `without the show's pace the scroll took ${Date.now() - fastStarted} ms`);
  assert.ok(sameScroll(smoothly, await scrolledOf(page)), "without the show's pace the page ends where the smooth scroll ended");
  await page.context().close();
});

test("on the idea board as it is before its thread, the driver finds what Playwright finds", { skip: noBrowser }, async () => {
  const product = await start(join(ROOT, "demo", "app"));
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
  const product = await start(join(ROOT, "demo", "built", "idea-board"));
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
  const product = await start(join(ROOT, "demo", "landing"));
  const page = await open(product.origin);
  const result = await differences(page);
  await page.context().close();
  assert.ok(result.compared > 300 && result.found > 60, `${result.compared} targets were compared and Playwright found ${result.found}`);
  assert.deepEqual(result.different, []);
});

test("a real show of the landing page runs through the driver, each step on the element Playwright finds", { skip: noBrowser }, async () => {
  const product = await start(join(ROOT, "demo", "built", "landing"));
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
