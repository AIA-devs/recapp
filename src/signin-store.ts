import { createHash } from "node:crypto";
import { chmod, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { recappHome } from "./config.js";
import type { Recap } from "./recap.js";
import { storedItems, type ProductSession } from "./signin.js";

export function sessionKey(cwd: string, productUrl: string): string {
  const origin = URL.canParse(productUrl) ? new URL(productUrl).origin : productUrl;
  return createHash("sha256").update(`${cwd}\n${origin}`).digest("hex").slice(0, 24);
}

function sound(value: unknown): value is ProductSession {
  if (typeof value !== "object" || value === null) return false;
  const session = value as Partial<ProductSession>;
  return typeof session.origin === "string" && typeof session.savedAt === "string" && storedItems(session.local) !== null && storedItems(session.session) !== null && storedItems(session.cookies) !== null;
}

export class SessionStore {
  constructor(private readonly dir: string) {}

  private file(key: string): string {
    return join(this.dir, `${key}.json`);
  }

  async read(key: string): Promise<ProductSession | null> {
    const raw = await readFile(this.file(key), "utf8").catch(() => null);
    if (raw === null) return null;
    try {
      const parsed: unknown = JSON.parse(raw);
      return sound(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  async write(key: string, session: ProductSession): Promise<void> {
    await mkdir(this.dir, { recursive: true, mode: 0o700 });
    const target = this.file(key);
    const draft = `${target}.${process.pid}.tmp`;
    await writeFile(draft, JSON.stringify(session), { mode: 0o600 });
    await chmod(draft, 0o600);
    await rename(draft, target);
  }

  async remove(key: string): Promise<void> {
    await rm(this.file(key), { force: true });
  }
}

export function signInSessions(home: string = recappHome()): SessionStore {
  return new SessionStore(join(home, "signin"));
}

export function signInKey(recap: Pick<Recap, "session" | "brief">): string | null {
  const url = recap.brief?.run.url ?? "";
  return url === "" ? null : sessionKey(recap.session.cwd, url);
}
