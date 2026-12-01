export const SESSION_PATH = "/__recapp/session";
export const SIGN_IN_MARK = "__recapp_signin";
export const SESSION_MARK = "__recapp_session";
export const MAX_SESSION_BYTES = 2 * 1024 * 1024;

const MAX_ITEMS = 400;
const AUTH_PATH = /(^|[/._-])(log-?in|sign-?in|sign-?on|sso|oauth2?|authorize|authenticate|auth|saml2?|openid-connect|adfs|cas)([/._-]|$)/i;
const LOGIN_PATH = /(^|\/)(log[-_]?in|sign[-_]?in|sign[-_]?on|sso)(\/|\.[a-z]+$|$)/i;
const AUTH_HOST = /^(login|signin|sso|auth|accounts?|id|identity|idp)[.-]/i;

export interface SignIn {
  provider: string | null;
  page: string | null;
}

export interface StoredItems {
  local: Record<string, string>;
  session: Record<string, string>;
}

export interface ProductSession extends StoredItems {
  origin: string;
  savedAt: string;
  cookies: Record<string, string>;
}

export interface PageSession extends StoredItems {
  at: string;
}

export interface PostedSession extends StoredItems {
  origin: string;
  cookies: Record<string, string>;
  update: boolean;
}

export function signInProvider(url: string): string | null {
  if (!URL.canParse(url)) return null;
  const to = new URL(url);
  if (to.protocol !== "http:" && to.protocol !== "https:") return null;
  const asked = to.searchParams;
  const oauth = asked.has("client_id") && (asked.has("redirect_uri") || asked.has("response_type"));
  const saml = asked.has("SAMLRequest") || asked.has("wtrealm");
  return oauth || saml || AUTH_PATH.test(to.pathname) || AUTH_HOST.test(to.hostname) ? to.origin : null;
}

export function looksLikeLoginPage(url: string): boolean {
  if (!URL.canParse(url, "http://product.invalid")) return false;
  return LOGIN_PATH.test(new URL(url, "http://product.invalid").pathname);
}

export function signInWords(signIn: SignIn): string {
  return signIn.provider ? `The product asked for a sign-in at ${signIn.provider}` : `The product asked for a sign-in${signIn.page ? ` on its page ${signIn.page}` : ""}`;
}

export function cookiesOf(header: string | undefined, skip: RegExp | null = null): Record<string, string> {
  const cookies: Record<string, string> = {};
  for (const part of (header ?? "").split(";")) {
    const at = part.indexOf("=");
    if (at <= 0) continue;
    const name = part.slice(0, at).trim();
    if (name === "" || (skip !== null && skip.test(name))) continue;
    cookies[name] = part.slice(at + 1).trim();
  }
  return cookies;
}

export function storedItems(value: unknown): Record<string, string> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const kept: Record<string, string> = {};
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > MAX_ITEMS) return null;
  for (const [key, text] of entries) {
    if (typeof text !== "string") return null;
    if (key !== SESSION_MARK && key !== SIGN_IN_MARK) kept[key] = text;
  }
  return kept;
}

export function postedSession(body: unknown, origin: string, cookieHeader: string | undefined, skip: RegExp | null = null): PostedSession | null {
  if (typeof body !== "object" || body === null) return null;
  const sent = body as { local?: unknown; session?: unknown; cookie?: unknown; update?: unknown };
  const local = storedItems(sent.local);
  const session = storedItems(sent.session);
  if (!local || !session || !URL.canParse(origin)) return null;
  const cookies = { ...cookiesOf(typeof sent.cookie === "string" ? sent.cookie : "", skip), ...cookiesOf(cookieHeader, skip) };
  return { origin: new URL(origin).origin, cookies, local, session, update: sent.update === true };
}

export function savedFrom(posted: PostedSession, now: Date = new Date()): ProductSession {
  return { origin: posted.origin, savedAt: now.toISOString(), cookies: posted.cookies, local: posted.local, session: posted.session };
}

function renewed(kept: Record<string, string>, sent: Record<string, string>): Record<string, string> {
  const next = { ...kept };
  for (const key of Object.keys(kept)) if (typeof sent[key] === "string") next[key] = sent[key];
  return next;
}

export function renewedBy(saved: ProductSession, posted: PostedSession, now: Date = new Date()): ProductSession | null {
  const next: ProductSession = { ...saved, local: renewed(saved.local, posted.local), session: renewed(saved.session, posted.session), cookies: renewed(saved.cookies, posted.cookies) };
  const same = JSON.stringify([next.local, next.session, next.cookies]) === JSON.stringify([saved.local, saved.session, saved.cookies]);
  return same ? null : { ...next, savedAt: now.toISOString() };
}

export function isEmpty(session: StoredItems & { cookies: Record<string, string> }): boolean {
  return Object.keys(session.local).length + Object.keys(session.session).length + Object.keys(session.cookies).length === 0;
}

export function pageSession(saved: ProductSession | null): PageSession | null {
  return saved ? { at: saved.savedAt, local: saved.local, session: saved.session } : null;
}

export function shownOrigin(session: Pick<ProductSession, "origin"> | null, productUrl: string): string {
  const actual = new URL(productUrl).origin;
  if (!session || !URL.canParse(session.origin)) return actual;
  const signedIn = new URL(session.origin);
  return signedIn.protocol === "http:" ? signedIn.origin : actual;
}

export function mappedHost(shown: string, productUrl: string): string | null {
  const from = new URL(shown);
  const to = new URL(productUrl);
  if (from.origin === to.origin) return null;
  const target = /^(localhost|\[::1\])$/.test(to.hostname) ? "127.0.0.1" : to.hostname;
  return `MAP ${from.hostname}:${from.port || "80"} ${target}:${to.port || "80"}`;
}

export function restoreSession(session: PageSession, origin: string | null, mark: string): void {
  if (origin !== null && location.origin !== origin) return;
  const areas = [
    ["localStorage", session.local],
    ["sessionStorage", session.session],
  ] as const;
  for (const [area, kept] of areas) {
    try {
      const storage = window[area];
      if (storage.getItem(mark) === session.at) continue;
      for (const key of Object.keys(kept)) storage.setItem(key, kept[key] ?? "");
      storage.setItem(mark, session.at);
    } catch {}
  }
}
