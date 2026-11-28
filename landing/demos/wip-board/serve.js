import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("./app/", import.meta.url));
const port = Number(process.env.PORT || 4000);
const host = process.env.HOST || "127.0.0.1";
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

function send(res, status, body, type = "text/plain; charset=utf-8", extra = {}) {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store", ...extra });
  res.end(body);
}

createServer(async (req, res) => {
  if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "Use GET");
  let path;
  try {
    path = decodeURIComponent(new URL(req.url ?? "/", "http://board.local").pathname);
  } catch {
    return send(res, 400, "Bad address");
  }
  const file = normalize(join(root, path));
  if (!file.startsWith(root) || file.split(sep).includes("..")) return send(res, 404, "Not found");
  const info = await stat(file).catch(() => null);
  if (info?.isDirectory()) {
    if (!path.endsWith("/")) return send(res, 302, "", undefined, { location: `${path}/` });
    const page = await readFile(join(file, "index.html")).catch(() => null);
    return page ? send(res, 200, page, types[".html"]) : send(res, 404, "Not found");
  }
  const body = info?.isFile() ? await readFile(file).catch(() => null) : null;
  if (!body) return send(res, 404, "Not found");
  send(res, 200, body, types[extname(file).toLowerCase()] ?? "application/octet-stream");
}).listen(port, host, () => console.log(`The board is at http://${host}:${port}/`));
