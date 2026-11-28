import { readFile, realpath, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const WEB_ROOT = fileURLToPath(new URL("./web/", import.meta.url));

export const PAGE_CACHE = "no-store";
export const ASSET_CACHE = "public, max-age=31536000, immutable";
export const FILE_CACHE = "no-cache";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".wasm": "application/wasm",
};

export interface WebFile {
  type: string;
  cache: string;
  body: Buffer;
}

export class WebAppMissing extends Error {
  constructor(root: string) {
    super(`The RECAPP web app is not built in ${root}. Run npm run build.`);
  }
}

export function isAppPath(path: string): boolean {
  return path === "/" || path === "/index.html" || path.startsWith("/r/");
}

export function contentType(path: string): string {
  return TYPES[extname(path).toLowerCase()] ?? "application/octet-stream";
}

async function fileAt(path: string): Promise<Buffer | null> {
  const info = await stat(path).catch(() => null);
  if (!info?.isFile()) return null;
  return readFile(path);
}

export async function libraryFile(bundle: string): Promise<WebFile | null> {
  const body = await fileAt(bundle);
  return body ? { type: contentType(bundle), cache: FILE_CACHE, body } : null;
}

export async function webFile(root: string, path: string): Promise<WebFile | null> {
  const base = resolve(root);
  if (isAppPath(path)) {
    const page = await fileAt(resolve(base, "index.html"));
    if (!page) throw new WebAppMissing(base);
    return { type: TYPES[".html"] ?? "text/html", cache: PAGE_CACHE, body: page };
  }
  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    return null;
  }
  if (!decoded.startsWith("/") || decoded.includes("\0") || decoded.includes("\\")) return null;
  const full = resolve(base, `.${decoded}`);
  if (!full.startsWith(base + sep)) return null;
  const [realBase, realFull] = await Promise.all([realpath(base).catch(() => null), realpath(full).catch(() => null)]);
  if (!realBase || !realFull || !realFull.startsWith(realBase + sep)) return null;
  const body = await fileAt(realFull);
  if (!body) return null;
  return { type: contentType(full), cache: decoded.startsWith("/assets/") ? ASSET_CACHE : FILE_CACHE, body };
}
