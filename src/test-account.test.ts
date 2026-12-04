import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { chromium } from "playwright";
import type { Brief, SignInRecipe, SignInStep } from "./recap.js";
import type { ProductSession } from "./signin.js";
import { SessionStore } from "./signin-store.js";
import { cleanUpAccount, filled, hiddenText, holdAccount, namesProduction, prepareAccount, printedValues, recipeOf, recipeProblem, SignInFailed, signInProduct } from "./test-account.js";

const skip = (await chromium.launch({ headless: true }).then(
  (found) => found.close().then(() => true),
  () => false,
))
  ? false
  : "the Playwright browser is not installed";

const step = (action: SignInStep["action"], extra: Partial<SignInStep> = {}): SignInStep => ({ action, find: "", role: "", query: "", value: "", ...extra });

function recipe(extra: Partial<SignInRecipe> = {}): SignInRecipe {
  return { account: "a test owner, owner@example.test", where: "the local database", prepare: "", steps: [], check: "/board", cleanup: "", ...extra };
}

const FORM: SignInStep[] = [
  step("goto", { value: "/login" }),
  step("fill", { find: "label", query: "Email", value: "owner@example.test" }),
  step("fill", { find: "label", query: "Password", value: "{{PASSWORD}}" }),
  step("click", { find: "role", role: "button", query: "Sign in" }),
];

let product: Server;
let origin = "";
let dir = "";

before(async () => {
  dir = await mkdtemp(join(tmpdir(), "recapp-test-account-"));
  if (skip) return;
  product = createServer((req, res) => {
    const signed = /(^|;\s*)sid=good/.test(req.headers.cookie ?? "");
    res.setHeader("content-type", "text/html");
    if (req.method === "POST" && req.url === "/login") {
      let body = "";
      req.on("data", (chunk: Buffer) => (body += chunk.toString()));
      req.on("end", () => {
        const form = new URLSearchParams(body);
        const right = form.get("email") === "owner@example.test" && form.get("password") === "s3cret-pass";
        if (!right) return void res.writeHead(303, { location: "/login?wrong=1" }).end();
        res.writeHead(303, { location: "/board", "set-cookie": "sid=good; HttpOnly; Path=/" }).end();
      });
      return;
    }
    if (req.method === "POST" && req.url === "/action") {
      let body = "";
      req.on("data", (chunk: Buffer) => (body += chunk.toString()));
      req.on("end", () => {
        const sent = JSON.parse(body) as { email?: string; password?: string };
        const right = sent.email === "owner@example.test" && sent.password === "s3cret-pass";
        setTimeout(() => {
          res.setHeader("content-type", "application/json");
          if (!right) return void res.end('{"to":"/app-login"}');
          res.writeHead(200, { "set-cookie": "sid=good; HttpOnly; Path=/" }).end('{"to":"/board"}');
        }, 1500);
      });
      return;
    }
    if (req.url === "/app-login") {
      return void res.end(
        `<title>Sign in</title><form id="f"><label>Email <input name="email"></label><label>Password <input name="password" type="password"></label><button>Sign in</button></form><script>document.getElementById("f").addEventListener("submit", async (event) => { event.preventDefault(); const data = new FormData(event.target); const answer = await fetch("/action", { method: "POST", body: JSON.stringify({ email: data.get("email"), password: data.get("password") }) }); location.assign((await answer.json()).to); });</script>`,
      );
    }
    if (req.url?.startsWith("/login")) {
      return void res.end(`<title>Sign in</title><form method="post" action="/login"><label>Email <input name="email"></label><label>Password <input name="password" type="password"></label><button>Sign in</button></form>`);
    }
    if (req.url === "/board" && !signed) return void res.writeHead(302, { location: "/login" }).end();
    if (req.url === "/spa") {
      return void res.end(`<title>Board</title><script>if (localStorage.getItem("token") !== "t-9") location.replace("/login")</script><h1>Board</h1>`);
    }
    res.end(`<title>Board</title><h1>Board</h1><script>sessionStorage.setItem("tab", "boats")</script>`);
  });
  await new Promise<void>((resolve) => product.listen(0, "127.0.0.1", resolve));
  origin = `http://127.0.0.1:${(product.address() as AddressInfo).port}`;
});

after(async () => {
  await rm(dir, { recursive: true, force: true });
  if (skip) return;
  product.closeAllConnections();
  await new Promise((resolve) => product.close(resolve));
});

test("a brief without sign-in steps has no recipe, and the recipe's text is trimmed", () => {
  const run: Brief["run"] = { kind: "web_app", install: "", start: "npm start", url: "http://localhost:3001", portEnv: "PORT", reset: "", notes: "" };
  assert.equal(recipeOf(run), null);
  assert.equal(recipeOf({ ...run, signIn: recipe() }), null);
  assert.deepEqual(recipeOf({ ...run, signIn: recipe({ steps: FORM, prepare: "  ./setup.sh \n", check: " /board " }) }), recipe({ steps: FORM, prepare: "./setup.sh", check: "/board" }));
});

test("a prepare or cleanup command that names production is not run", () => {
  assert.equal(namesProduction("node scripts/create-user.mjs --env=production"), true);
  assert.equal(namesProduction("DB=prod ./seed.sh"), true);
  assert.equal(namesProduction("./setup.sh && node session.mjs exhibitor"), false);
  assert.equal(namesProduction("npm run seed:products"), false);
  assert.match(recipeProblem(recipe({ steps: FORM, prepare: "./create.sh --target production" })) ?? "", /^The prepare command of the sign-in names production, so RECAPP does not run it/);
  assert.match(recipeProblem(recipe({ steps: FORM, cleanup: "PROD=1 ./drop.sh" })) ?? "", /^The cleanup command of the sign-in names production/);
  assert.match(recipeProblem(recipe({ steps: [step("cookie", { value: "x" })] })) ?? "", /step 1 sets a cookie but does not name it/);
  assert.equal(recipeProblem(recipe({ steps: FORM, prepare: "./setup.sh" })), null);
});

test("values printed by prepare go into the steps and never into what is shown", () => {
  const values = printedValues("creating the user\nRECAPP_PASSWORD=s3cret-pass\nRECAPP_TOKEN=abc.def\nnot_a_value=1\n");
  assert.deepEqual(values, { PASSWORD: "s3cret-pass", TOKEN: "abc.def" });
  assert.equal(filled("{{PASSWORD}}", values), "s3cret-pass");
  assert.equal(filled("Bearer {{ TOKEN }}", values), "Bearer abc.def");
  assert.throws(() => filled("{{CODE}}", values), /uses \{\{CODE\}\}, but the prepare command did not print RECAPP_CODE=/);
  assert.equal(hiddenText("RECAPP_PASSWORD=s3cret-pass\nlogin with s3cret-pass failed", values), "RECAPP_PASSWORD=(hidden)\nlogin with (hidden) failed");
});

test("prepare runs in the project folder, returns what it printed and keeps it out of the log; cleanup gets it back as variables", async () => {
  const log = join(dir, "prepare.log");
  const values = await prepareAccount(recipe({ prepare: 'echo "making $RECAPP_PRODUCT_URL in $(basename "$PWD")"; echo RECAPP_PASSWORD=s3cret-pass; echo RECAPP_ID=u-42' }), dir, log, "http://localhost:4870");
  assert.deepEqual(values, { PASSWORD: "s3cret-pass", ID: "u-42" });
  await cleanUpAccount(recipe({ cleanup: 'echo "removing $RECAPP_ID" > removed.txt; echo "with $RECAPP_PASSWORD"' }), dir, log, values);
  assert.equal(await readFile(join(dir, "removed.txt"), "utf8"), "removing u-42\n");
  const written = await readFile(log, "utf8");
  assert.match(written, /making http:\/\/localhost:4870 in recapp-test-account-/);
  assert.match(written, /RECAPP_PASSWORD=\(hidden\)/);
  assert.match(written, /with \(hidden\)/);
  assert.doesNotMatch(written, /s3cret-pass/);
});

test("a prepare command that fails says so and what it printed stays hidden in the log", async () => {
  const log = join(dir, "failed.log");
  await assert.rejects(prepareAccount(recipe({ prepare: "echo RECAPP_PASSWORD=s3cret-pass; exit 4" }), dir, log, "http://localhost:4870"), /^Error: The command that prepares the test account "echo RECAPP_PASSWORD=s3cret-pass; exit 4" ended with code 4/);
  assert.doesNotMatch(await readFile(log, "utf8"), /RECAPP_PASSWORD=s3cret-pass/);
});

test("a recording and a live page of one project share its test account, and the last of them removes it with the sign-in it left", async () => {
  const folder = await mkdtemp(join(dir, "held-"));
  const log = join(folder, "account.log");
  const shared = recipe({ prepare: "echo made >> made.txt; echo RECAPP_ID=u-42", cleanup: 'echo "removed $RECAPP_ID" >> removed.txt' });
  const store = new SessionStore(join(folder, "sessions"));
  const saved = (savedAt: string): ProductSession => ({ origin: "http://localhost:3001", savedAt, cookies: { sid: "good" }, local: {}, session: {} });
  const recording = await holdAccount(shared, folder);
  const live = await holdAccount(shared, folder);
  assert.deepEqual(await Promise.all([recording.prepare(log, "http://localhost:4870"), live.prepare(log, "http://localhost:4871")]), [{ ID: "u-42" }, { ID: "u-42" }]);
  assert.equal(await readFile(join(folder, "made.txt"), "utf8"), "made\n", "prepare ran once");
  await recording.keep(store, "lockers", saved("2026-12-04T10:00:00.000Z"));
  await live.keep(store, "lockers", saved("2026-12-04T10:01:00.000Z"));
  await live.keep(store, "boats", saved("2026-12-04T10:02:00.000Z"));
  await store.write("boats", saved("2026-12-04T10:03:00.000Z"));
  assert.equal(await recording.release(log), "kept");
  assert.equal(await recording.release(log), "nothing");
  await assert.rejects(readFile(join(folder, "removed.txt"), "utf8"), /ENOENT/, "the account the live page still uses is not removed");
  assert.equal((await store.read("lockers"))?.savedAt, "2026-12-04T10:01:00.000Z");
  assert.equal(await live.release(log), "removed");
  assert.equal(await readFile(join(folder, "removed.txt"), "utf8"), "removed u-42\n");
  assert.equal(await store.read("lockers"), null, "the sign-in of the removed account is not kept");
  assert.equal((await store.read("boats"))?.savedAt, "2026-12-04T10:03:00.000Z", "a sign-in saved since then stays");
  const again = await holdAccount(shared, folder);
  await again.prepare(log, "http://localhost:4870");
  assert.equal(await readFile(join(folder, "made.txt"), "utf8"), "made\nmade\n", "the next one prepares the account afresh");
  assert.equal(await again.release(log), "removed");
});

test("signs in through the product's own form and keeps its cookies and storage", { skip }, async () => {
  const session = await signInProduct(recipe({ steps: FORM }), `${origin}/`, { PASSWORD: "s3cret-pass" });
  assert.equal(session.origin, origin);
  assert.deepEqual(session.cookies, { sid: "good" });
  assert.deepEqual(session.session, { tab: "boats" });
});

test("a form that signs in with a script waits for the product's answer before the next page is opened", { skip }, async () => {
  const steps = [step("goto", { value: "/app-login" }), ...FORM.slice(1)];
  const session = await signInProduct(recipe({ steps }), `${origin}/`, { PASSWORD: "s3cret-pass" });
  assert.deepEqual(session.cookies, { sid: "good" });
});

test("a cookie or a stored value from prepare signs in without a form", { skip }, async () => {
  const cookie = await signInProduct(recipe({ steps: [step("cookie", { query: "sid", value: "{{TOKEN}}" })] }), `${origin}/`, { TOKEN: "good" });
  assert.deepEqual(cookie.cookies, { sid: "good" });
  const stored = await signInProduct(recipe({ steps: [step("storage", { query: "token", value: "{{TOKEN}}" })], check: "/spa" }), `${origin}/`, { TOKEN: "t-9" });
  assert.equal(stored.local.token, "t-9");
});

test("a sign-in that ends on the sign-in page fails with the page, and the password never shows", { skip }, async () => {
  await assert.rejects(signInProduct(recipe({ steps: FORM }), `${origin}/`, { PASSWORD: "wrong-pass" }), (error: unknown) => {
    assert.ok(error instanceof SignInFailed);
    assert.match(error.message, /^Opening \/board after signing in still showed a sign-in page, at \/login, so the sign-in did not work$/);
    assert.match(error.url, /\/login$/);
    assert.match(error.aria, /Password/);
    assert.doesNotMatch(`${error.message} ${error.aria}`, /wrong-pass/);
    return true;
  });
  await assert.rejects(signInProduct(recipe({ steps: [FORM[0] as SignInStep, step("click", { find: "role", role: "button", query: "Log in" })] }), `${origin}/`, {}), /^Error: sign-in step 2: click the button "Log in" did not work: /);
});
