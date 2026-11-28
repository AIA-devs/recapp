import { createServer, type Server } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, resolve } from "node:path";

const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
};

export interface StaticServer {
  url: string;
  close(): Promise<void>;
}

export async function serve(root: string, pages: Record<string, string> = {}): Promise<StaticServer> {
  const base = resolve(root);
  const server: Server = createServer((request, response) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    const page = pages[url.pathname];
    if (page !== undefined) {
      response.writeHead(200, { "content-type": TYPES[".html"] ?? "text/html" });
      response.end(page);
      return;
    }
    const path = normalize(join(base, decodeURIComponent(url.pathname)));
    if (!path.startsWith(base)) {
      response.writeHead(403).end();
      return;
    }
    readFile(path)
      .then((body) => {
        response.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" });
        response.end(body);
      })
      .catch(() => response.writeHead(404).end());
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const address = server.address();
  const port = typeof address === "object" && address ? address.port : 0;
  return {
    url: `http://127.0.0.1:${String(port)}`,
    close: () => new Promise<void>((done) => server.close(() => done())),
  };
}

export const HARNESS = `<!doctype html>
<html><head><meta charset="utf-8"><title>visuals harness</title>
<style>html,body{margin:0;padding:0;background:#777}#stage{width:WIDTHpx;height:HEIGHTpx}</style>
</head><body><div id="stage"></div>
<script type="module">
import * as lib from "/dist/visuals.js";
window.lib = lib;
window.harnessReady = true;
</script></body></html>`;

export function harness(width: number, height: number): string {
  return HARNESS.replace("WIDTH", String(width)).replace("HEIGHT", String(height));
}
