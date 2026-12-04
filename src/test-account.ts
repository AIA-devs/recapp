import { appendFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, type BrowserContext, type Page, type Request } from "playwright";
import { runCommand } from "./app.js";
import { GUARDED_CONTEXT, GUARDED_LAUNCH, guardPage, insideProduct, type Refusal } from "./guard.js";
import { COLOR_SCHEME, VIEWPORT, type Beat } from "./presentation.js";
import { ariaOf, runBeat, settle, within } from "./recorder.js";
import type { Brief, SignInRecipe, SignInStep } from "./recap.js";
import type { SessionStore } from "./signin-store.js";
import { looksLikeLoginPage, type ProductSession } from "./signin.js";

export const ACCOUNT_COMMAND_LIMIT_MS = 180_000;
export const SIGN_IN_LIMIT_MS = 90_000;
const STEP_LIMIT_MS = 30_000;
const ANSWERS_LIMIT_MS = 20_000;
const QUIET_MS = 500;
const LASTING = new Set(["eventsource", "websocket"]);
const ARIA_LIMIT = 6000;
const HIDDEN = "(hidden)";
const SHORTEST_HIDDEN = 4;

const VALUE_LINE = /^RECAPP_([A-Z][A-Z0-9_]*)=(.*)$/;
const PLACEHOLDER = /\{\{\s*([A-Z][A-Z0-9_]*)\s*\}\}/g;
const PRODUCTION = /(^|[^a-z0-9])(prod|production)([^a-z0-9]|$)/i;

export type Values = Record<string, string>;

export class SignInFailed extends Error {
  constructor(
    message: string,
    readonly url: string,
    readonly aria: string,
  ) {
    super(message);
  }
}

function trimmed(step: SignInStep): SignInStep {
  return { action: step.action, find: step.find, role: step.role.trim(), query: step.query, value: step.value };
}

export function recipeOf(run: Brief["run"] | null | undefined): SignInRecipe | null {
  const recipe = run?.signIn;
  if (!recipe || !Array.isArray(recipe.steps) || recipe.steps.length === 0) return null;
  return {
    account: recipe.account.trim(),
    where: recipe.where.trim(),
    prepare: recipe.prepare.trim(),
    steps: recipe.steps.map(trimmed),
    check: recipe.check.trim(),
    cleanup: recipe.cleanup.trim(),
  };
}

export function namesProduction(command: string): boolean {
  return PRODUCTION.test(command);
}

export function recipeProblem(recipe: SignInRecipe): string | null {
  for (const [name, command] of [
    ["prepare", recipe.prepare],
    ["cleanup", recipe.cleanup],
  ] as const) {
    if (namesProduction(command)) return `The ${name} command of the sign-in names production, so RECAPP does not run it: "${command}". A test account is made only in the development environment.`;
  }
  for (const [index, step] of recipe.steps.entries()) {
    if ((step.action === "cookie" || step.action === "storage") && step.query.trim() === "") return `Sign-in step ${index + 1} sets a ${step.action === "cookie" ? "cookie" : "stored value"} but does not name it`;
  }
  return null;
}

export function printedValues(stdout: string): Values {
  const values: Values = {};
  for (const line of stdout.split(/\r?\n/)) {
    const found = VALUE_LINE.exec(line.trim());
    if (found?.[1] !== undefined) values[found[1]] = found[2] ?? "";
  }
  return values;
}

export function hiddenText(text: string, values: Values): string {
  let shown = text
    .split("\n")
    .map((line) => {
      const found = VALUE_LINE.exec(line.trim());
      return found ? `RECAPP_${found[1]}=${HIDDEN}` : line;
    })
    .join("\n");
  const secrets = Object.values(values)
    .filter((value) => value.length >= SHORTEST_HIDDEN)
    .sort((a, b) => b.length - a.length);
  for (const secret of secrets) shown = shown.split(secret).join(HIDDEN);
  return shown;
}

export function filled(text: string, values: Values): string {
  return text.replace(PLACEHOLDER, (_whole, name: string) => {
    const value = values[name];
    if (value === undefined) throw new Error(`The sign-in uses {{${name}}}, but the prepare command did not print RECAPP_${name}=...`);
    return value;
  });
}

export function valueEnv(values: Values): Record<string, string> {
  return Object.fromEntries(Object.entries(values).map(([name, value]) => [`RECAPP_${name}`, value]));
}

export function stepWords(step: SignInStep, index: number): string {
  const number = `sign-in step ${index + 1}`;
  if (step.action === "goto") return `${number}: open ${step.value}`;
  if (step.action === "press") return `${number}: press ${step.value}`;
  if (step.action === "cookie") return `${number}: set the cookie ${step.query}`;
  if (step.action === "storage") return `${number}: keep ${step.query} in the page's storage`;
  const target = step.find === "role" ? `the ${step.role || "element"} "${step.query}"` : `the element found by ${step.find || "nothing"} "${step.query}"`;
  return `${number}: ${step.action} ${target}`;
}

function beatOf(step: SignInStep, index: number, values: Values): Beat {
  if (step.action === "cookie" || step.action === "storage") throw new Error(`${stepWords(step, index)} is not a browser action`);
  return { kind: "do", text: stepWords(step, index), action: step.action, find: step.find, role: step.role, query: step.query, value: filled(step.value, values) };
}

export async function prepareAccount(recipe: SignInRecipe, cwd: string, logPath: string, productUrl: string, timeoutMs = ACCOUNT_COMMAND_LIMIT_MS): Promise<Values> {
  if (recipe.prepare === "") return {};
  const printed = await runCommand(recipe.prepare, cwd, logPath, {
    what: "command that prepares the test account",
    timeoutMs,
    env: { RECAPP_PRODUCT_URL: productUrl },
    hide: (output) => hiddenText(output, printedValues(output)),
  });
  return printedValues(printed);
}

export async function cleanUpAccount(recipe: SignInRecipe, cwd: string, logPath: string, values: Values, timeoutMs = ACCOUNT_COMMAND_LIMIT_MS): Promise<void> {
  if (recipe.cleanup === "") return;
  await runCommand(recipe.cleanup, cwd, logPath, { what: "command that removes the test account", timeoutMs, env: valueEnv(values), hide: (output) => hiddenText(output, values) });
}

export type Released = "removed" | "kept" | "nothing";

export interface AccountHold {
  readonly values: Values;
  prepare(logPath: string, productUrl: string): Promise<Values>;
  keep(store: SessionStore, key: string, session: ProductSession): Promise<void>;
  release(logPath: string, removing?: () => unknown): Promise<Released>;
}

interface Kept {
  store: SessionStore;
  key: string;
  savedAt: string;
}

interface Held {
  values: Values;
  holders: number;
  prepared: Promise<Values> | null;
  leaving: Promise<void> | null;
  kept: Kept[];
}

const held = new Map<string, Held>();

function heldKey(recipe: SignInRecipe, cwd: string): string {
  return JSON.stringify([resolve(cwd), recipe.prepare, recipe.cleanup]);
}

export async function holdAccount(recipe: SignInRecipe, cwd: string): Promise<AccountHold> {
  const key = heldKey(recipe, cwd);
  let entry = held.get(key);
  while (entry?.leaving) {
    await entry.leaving.catch(() => {});
    entry = held.get(key);
  }
  if (!entry) {
    entry = { values: {}, holders: 0, prepared: null, leaving: null, kept: [] };
    held.set(key, entry);
  }
  const own = entry;
  own.holders++;
  let released = false;
  return {
    get values() {
      return own.values;
    },
    async prepare(logPath, productUrl) {
      if (recipe.prepare === "") return {};
      if (own.prepared) {
        await appendFile(logPath, "The test account is in use by another recording or live page of this project, so its prepare command was not run again\n").catch(() => {});
        return own.prepared;
      }
      const prepared = prepareAccount(recipe, cwd, logPath, productUrl).then((values) => (own.values = values));
      own.prepared = prepared;
      prepared.catch(() => {
        if (own.prepared === prepared) own.prepared = null;
      });
      return prepared;
    },
    async keep(store, sessionKey, session) {
      await store.write(sessionKey, session);
      own.kept = [...own.kept.filter((kept) => kept.key !== sessionKey || kept.store !== store), { store, key: sessionKey, savedAt: session.savedAt }];
    },
    async release(logPath, removing) {
      if (released) return "nothing";
      released = true;
      if (--own.holders > 0) return "kept";
      if (recipe.cleanup === "") {
        held.delete(key);
        return "nothing";
      }
      own.leaving = (async () => {
        try {
          await removing?.();
          await cleanUpAccount(recipe, cwd, logPath, own.values);
          for (const kept of own.kept) if ((await kept.store.read(kept.key))?.savedAt === kept.savedAt) await kept.store.remove(kept.key);
        } finally {
          held.delete(key);
        }
      })();
      await own.leaving;
      return "removed";
    },
  };
}

async function onLoginPage(page: Page): Promise<boolean> {
  const asks = await page
    .locator('input[type="password"]:visible')
    .count()
    .catch(() => 0);
  return asks > 0 || looksLikeLoginPage(page.url());
}

async function storedOf(page: Page): Promise<{ local: Record<string, string>; session: Record<string, string> }> {
  return page.evaluate(() => {
    const read = (storage: Storage): Record<string, string> => {
      const kept: Record<string, string> = {};
      for (let index = 0; index < storage.length; index++) {
        const key = storage.key(index);
        if (key !== null) kept[key] = storage.getItem(key) ?? "";
      }
      return kept;
    };
    return { local: read(window.localStorage), session: read(window.sessionStorage) };
  });
}

async function cookiesOf(context: BrowserContext, origin: string): Promise<Record<string, string>> {
  const cookies: Record<string, string> = {};
  for (const cookie of await context.cookies(origin)) cookies[cookie.name] = cookie.value;
  return cookies;
}

async function failure(page: Page, message: string, values: Values): Promise<SignInFailed> {
  const aria = (await ariaOf(page).catch(() => "")).slice(0, ARIA_LIMIT);
  return new SignInFailed(hiddenText(message, values), page.url(), hiddenText(aria, values));
}

export function answersOf(page: Page, limitMs = ANSWERS_LIMIT_MS): () => Promise<void> {
  const open = new Set<Request>();
  let changed = Date.now();
  page.on("request", (request) => {
    if (LASTING.has(request.resourceType())) return;
    open.add(request);
    changed = Date.now();
  });
  const done = (request: Request): void => {
    if (open.delete(request)) changed = Date.now();
  };
  page.on("requestfinished", done);
  page.on("requestfailed", done);
  return async () => {
    const until = Date.now() + limitMs;
    while (Date.now() < until && (open.size > 0 || Date.now() - changed < QUIET_MS)) await new Promise((resolve) => setTimeout(resolve, 50));
  };
}

async function doStep(context: BrowserContext, page: Page, step: SignInStep, index: number, productUrl: string, values: Values, answered: () => Promise<void>): Promise<void> {
  if (step.action === "cookie") {
    await context.addCookies([{ name: step.query.trim(), value: filled(step.value, values), url: new URL(productUrl).origin }]);
    return;
  }
  if (step.action === "storage") {
    if (!URL.canParse(page.url()) || new URL(page.url()).origin !== new URL(productUrl).origin) await page.goto(insideProduct("/", productUrl), { waitUntil: "load" });
    await page.evaluate(([key, value]) => window.localStorage.setItem(key ?? "", value ?? ""), [step.query.trim(), filled(step.value, values)]);
    return;
  }
  await runBeat(page, beatOf(step, index, values), productUrl, {
    limitMs: STEP_LIMIT_MS,
    settle: async (acted) => {
      await settle(acted);
      await answered();
    },
  });
}

export async function signInProduct(recipe: SignInRecipe, productUrl: string, values: Values, limitMs = SIGN_IN_LIMIT_MS): Promise<ProductSession> {
  const origin = new URL(productUrl).origin;
  const browser = await chromium.launch({ headless: true, handleSIGINT: false, handleSIGTERM: false, handleSIGHUP: false, ...GUARDED_LAUNCH });
  try {
    const context = await browser.newContext({ viewport: { ...VIEWPORT }, colorScheme: COLOR_SCHEME, ...GUARDED_CONTEXT });
    const page = await context.newPage();
    const refusals: Refusal[] = [];
    await guardPage(context, page, productUrl, (refusal) => refusals.push(refusal));
    const answered = answersOf(page);
    const work = async (): Promise<ProductSession> => {
      for (const [index, step] of recipe.steps.entries()) {
        try {
          await doStep(context, page, step, index, productUrl, values, answered);
        } catch (error) {
          const said = error instanceof Error ? error.message.split("\n")[0] : String(error);
          throw await failure(page, `${stepWords(step, index)} did not work: ${said}`, values);
        }
        const refused = refusals.find((refusal) => refusal.breaks);
        if (refused) throw await failure(page, `${stepWords(step, index)}: ${refused.text}`, values);
      }
      if (recipe.check !== "") await page.goto(insideProduct(recipe.check, productUrl), { waitUntil: "load" });
      else if (page.url() === "about:blank") await page.goto(insideProduct("/", productUrl), { waitUntil: "load" });
      await settle(page);
      if (await onLoginPage(page)) {
        const where = recipe.check !== "" ? `Opening ${recipe.check} after signing in` : "After the sign-in steps the page";
        throw await failure(page, `${where} still showed a sign-in page, at ${new URL(page.url()).pathname}, so the sign-in did not work`, values);
      }
      const stored = await storedOf(page);
      return { origin, savedAt: new Date().toISOString(), cookies: await cookiesOf(context, origin), local: stored.local, session: stored.session };
    };
    return await within(work(), limitMs, () => new SignInFailed(`Signing in did not finish within ${Math.round(limitMs / 1000)} s`, page.url(), ""));
  } finally {
    await browser.close().catch(() => {});
  }
}

export function accountWords(recipe: SignInRecipe): string {
  const who = recipe.account !== "" ? recipe.account : "a test account";
  return recipe.where !== "" ? `${who}, in ${recipe.where}` : who;
}
