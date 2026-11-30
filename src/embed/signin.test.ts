import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { chromium, type Browser } from "playwright";
import type { PageSession, PostedSession } from "../signin.js";
import { leadsOutside, outsidePage } from "./proxy.js";
import { noBrowser, openStage, type Stage } from "./testing.js";

let browser: Browser;
let product: Server;
let provider: Server;
let stage: Stage;
let providerOrigin = "";
let kept: PageSession | null = null;
const posted: PostedSession[] = [];
const reached: string[] = [];

function listen(server: Server): Promise<number> {
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve((server.address() as AddressInfo).port)));
}

function until<T>(read: () => T | undefined, limitMs = 15_000): Promise<T> {
  const began = Date.now();
  return new Promise((resolve, reject) => {
    const look = (): void => {
      const found = read();
      if (found !== undefined) return resolve(found);
      if (Date.now() - began > limitMs) return reject(new Error("It did not happen in time"));
      setTimeout(look, 50);
    };
    look();
  });
}

before(async () => {
  if (noBrowser) return;
  provider = createServer((req, res) => {
    const asked = new URL(req.url ?? "/", "http://provider.local");
    reached.push(asked.pathname);
    const back = asked.searchParams.get("redirect_uri");
    if (!back) return void res.writeHead(200, { "content-type": "text/html", "x-frame-options": "DENY" }).end("<title>Provider</title>");
    res.writeHead(302, { location: `${back}?code=c-1&state=s-1` }).end();
  });
  providerOrigin = `http://127.0.0.1:${await listen(provider)}`;
  product = createServer((req, res) => {
    const { pathname } = new URL(req.url ?? "/", "http://product.local");
    const ask = `${providerOrigin}/realms/acme/auth?client_id=spa&response_type=code&redirect_uri=`;
    if (pathname === "/sso") return void res.writeHead(302, { location: `${ask}http%3A%2F%2Fapp.local%2Fcallback` }).end();
    res.setHeader("content-type", "text/html; charset=utf-8");
    if (pathname === "/login") {
      return void res.end(`<!doctype html><title>Sign in</title><h1>Sign in</h1><button onclick="location.assign('${ask}' + encodeURIComponent(location.origin + '/callback'))">Login</button>`);
    }
    if (pathname === "/callback") {
      res.setHeader("set-cookie", "sid=cookie-1; Path=/; HttpOnly");
      return void res.end(
        `<!doctype html><title>Signing in</title><script>fetch("/token").then((answer) => answer.text()).then((token) => { sessionStorage.setItem("token", token); localStorage.setItem("theme", "dark"); history.replaceState({}, "", "/"); document.title = "Lockers"; })</script>`,
      );
    }
    if (pathname === "/token") return void setTimeout(() => res.writeHead(200, { "content-type": "text/plain" }).end("t-new"), 150);
    if (pathname === "/link") return void res.end(`<!doctype html><title>Link</title><a href="${ask}x">Sign in with the company account</a>`);
    if (pathname === "/form") {
      return void res.end(`<!doctype html><title>Form</title><button onclick="sessionStorage.setItem('token', 't-form')">Log in with the form</button>`);
    }
    res.end(`<!doctype html><title>Lockers</title><h1>Lockers</h1><p id="who"></p><script>document.getElementById("who").textContent = String(sessionStorage.getItem("token")) + " " + String(localStorage.getItem("theme"))</script>`);
  });
  browser = await chromium.launch({ headless: true });
  stage = await openStage(`http://127.0.0.1:${await listen(product)}/`, browser, { extras: { session: () => kept, onSession: (session) => posted.push(session) } });
});

after(async () => {
  if (noBrowser) return;
  await stage.close();
  await browser.close();
  for (const server of [product, provider]) {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});

test("a redirect that leaves the product is told from one that stays inside it", () => {
  const target = new URL("http://127.0.0.1:4000/");
  assert.equal(leadsOutside(302, "https://idp.example.com/auth?client_id=spa", target), "https://idp.example.com/auth?client_id=spa");
  assert.equal(leadsOutside(302, "/inside", target), null);
  assert.equal(leadsOutside(302, "http://localhost:4000/inside", target), null);
  assert.equal(leadsOutside(200, "https://idp.example.com/", target), null);
  assert.equal(leadsOutside(302, undefined, target), null);
  assert.match(outsidePage('https://idp.example.com/auth?a="1"'), /data-recapp-outside="https:\/\/idp\.example\.com\/auth\?a=&quot;1&quot;".*The product went to https:\/\/idp\.example\.com, which cannot be shown inside the recap/s);
});

test("a page in the frame that goes to the identity provider stays where it is and says where it wanted to go", { skip: noBrowser }, async () => {
  await stage.open("/login");
  const outside = stage.next("outside");
  await stage.frame().getByRole("button", { name: "Login" }).click();
  const event = await outside;
  assert.ok(event.event === "outside" && event.url.startsWith(`${providerOrigin}/realms/acme/auth?client_id=spa`));
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.equal(await stage.peek("location.pathname"), "/login");
  assert.deepEqual(reached, [], "the frame never asked the provider for its page");
});

test("a step of the show that would follow a link to the provider is refused and says where the link leads", { skip: noBrowser }, async () => {
  await stage.open("/link");
  const outside = stage.next("outside");
  const step = { text: "Follow the sign-in link", action: "click" as const, find: "role" as const, role: "link", query: "Sign in with the company account", value: "" };
  await assert.rejects(stage.link.send("act", { step, pace: "fast" }), /outside the product, so it was not followed/);
  const event = await outside;
  assert.ok(event.event === "outside" && event.url.startsWith(`${providerOrigin}/realms/acme/auth?client_id=spa`));
  assert.deepEqual(reached, []);
});

test("a product that sends the frame to the provider by a redirect gets a page that says so instead", { skip: noBrowser }, async () => {
  const outside = stage.next("outside");
  const ready = stage.next("ready");
  await stage.load("/sso");
  const event = await outside;
  await ready;
  assert.ok(event.event === "outside" && event.url.startsWith(`${providerOrigin}/realms/acme/auth`));
  assert.match(await stage.peek("document.body.textContent"), /The product went to http:\/\/127\.0\.0\.1:\d+, which cannot be shown inside the recap/);
  assert.deepEqual(reached, []);
});

test("signing in in a window of its own hands RECAPP the session and closes the window", { skip: noBrowser }, async () => {
  posted.length = 0;
  const opening = stage.page.context().waitForEvent("page");
  await stage.page.evaluate((to) => void window.open(to), `${stage.origin}/login?__recapp_signin=1`);
  const popup = await opening;
  await popup.waitForLoadState("load");
  assert.equal(new URL(popup.url()).search, "", "the mark is taken out of the address before the product reads it");
  const closed = popup.waitForEvent("close");
  await popup.getByRole("button", { name: "Login" }).click();
  const session = await until<PostedSession>(() => posted[0]);
  await closed;
  assert.deepEqual(session, { origin: stage.origin, cookies: { sid: "cookie-1" }, local: { theme: "dark" }, session: { token: "t-new" }, update: false });
  assert.deepEqual(reached, ["/realms/acme/auth"]);
});

test("a sign-in without a provider is taken when the recap page says the person is done", { skip: noBrowser }, async () => {
  posted.length = 0;
  const opening = stage.page.context().waitForEvent("page");
  await stage.page.evaluate((to) => {
    (window as unknown as { signIn_: Window | null }).signIn_ = window.open(to);
  }, `${stage.origin}/form?__recapp_signin=1`);
  const popup = await opening;
  await popup.waitForLoadState("load");
  await popup.getByRole("button", { name: "Log in with the form" }).click();
  await new Promise((resolve) => setTimeout(resolve, 300));
  assert.deepEqual(posted, [], "nothing is taken before the person says so");
  const closed = popup.waitForEvent("close");
  await stage.page.evaluate((origin) => (window as unknown as { signIn_: Window }).signIn_.postMessage({ recapp: 1, signIn: "done" }, origin), stage.origin);
  const session = await until<PostedSession>(() => posted[0]);
  await closed;
  assert.equal(session.session.token, "t-form");
});

test("the frame gets the kept session before the product's own scripts run, again after a clean start, and reports a renewed token", { skip: noBrowser }, async () => {
  kept = { at: "2026-11-30T10:00:00.000Z", local: { theme: "light" }, session: { token: "t-kept" } };
  await stage.open("/");
  assert.equal(await stage.peek("document.getElementById('who').textContent"), "t-kept light");
  await stage.peek("sessionStorage.setItem('token', 't-own'), 1");
  await stage.open("/");
  assert.equal(await stage.peek("document.getElementById('who').textContent"), "t-own light", "what the product changed since is left alone");
  await until(() => posted.find((session) => session.session.token === "t-own"));
  await stage.open("/?__recapp_fresh=1");
  assert.equal(await stage.peek("document.getElementById('who').textContent"), "t-kept light", "a clean start is signed in again");
  posted.length = 0;
  await stage.peek("sessionStorage.setItem('token', 't-renewed'), 1");
  await stage.open("/login");
  const renewed = await until<PostedSession>(() => posted[0]);
  assert.deepEqual([renewed.update, renewed.session, renewed.local], [true, { token: "t-renewed" }, { theme: "light" }]);
  kept = null;
});
