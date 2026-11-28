import { createServer, request } from "node:http";
import { connect } from "node:net";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const DRIVER_PATH = "/__recapp/driver.js";
const HOP = new Set(["connection", "keep-alive", "proxy-connection", "transfer-encoding", "upgrade", "te", "trailer"]);

function withoutCookies(header, hidden) {
  if (!header) return undefined;
  const kept = header
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part !== "" && !hidden.test(part.split("=")[0] ?? ""));
  return kept.length > 0 ? kept.join("; ") : undefined;
}

function framedBy(csp, stageOrigin) {
  const kept = String(csp)
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part !== "" && !/^frame-ancestors\b/i.test(part));
  kept.push(`frame-ancestors ${stageOrigin}`);
  return kept.join("; ");
}

function nonceOf(csp) {
  return /'nonce-([^']+)'/.exec(String(csp ?? ""))?.[1] ?? null;
}

function inject(html, tag) {
  const head = /<head[^>]*>/i.exec(html);
  if (head) return html.slice(0, head.index + head[0].length) + tag + html.slice(head.index + head[0].length);
  const doctype = /^\s*<!doctype[^>]*>/i.exec(html);
  if (doctype) return doctype[0] + tag + html.slice(doctype[0].length);
  return tag + html;
}

export async function startProxy({ productPort, port, stageOrigin, host = "0.0.0.0", prefix = "", hiddenCookies = /^recapp_key_/ }) {
  const productHost = `127.0.0.1:${productPort}`;
  const productOrigin = `http://${productHost}`;
  const driver = await readFile(join(here, "driver.js"), "utf8");
  const stageOf = (req) => (typeof stageOrigin === "function" ? stageOrigin(req) : stageOrigin);

  function upstreamHeaders(req) {
    const headers = {};
    for (const [name, value] of Object.entries(req.headers)) {
      if (!HOP.has(name)) headers[name] = value;
    }
    headers.host = productHost;
    headers["accept-encoding"] = "identity";
    const cookie = withoutCookies(req.headers.cookie, hiddenCookies);
    if (cookie === undefined) delete headers.cookie;
    else headers.cookie = cookie;
    if (headers.origin) headers.origin = productOrigin;
    if (headers.referer) {
      try {
        const referer = new URL(headers.referer);
        headers.referer = productOrigin + referer.pathname.slice(prefix.length) + referer.search;
      } catch {
        delete headers.referer;
      }
    }
    return headers;
  }

  function downstreamHeaders(upstream, stage) {
    const headers = {};
    for (const [name, value] of Object.entries(upstream.headers)) {
      if (!HOP.has(name)) headers[name] = value;
    }
    delete headers["x-frame-options"];
    delete headers["content-security-policy-report-only"];
    headers["content-security-policy"] = headers["content-security-policy"]
      ? framedBy(headers["content-security-policy"], stage)
      : `frame-ancestors ${stage}`;
    if (headers.location) {
      try {
        const to = new URL(headers.location, productOrigin);
        if (to.origin === productOrigin) headers.location = prefix + to.pathname + to.search + to.hash;
      } catch {}
    }
    if (headers["set-cookie"]) {
      headers["set-cookie"] = headers["set-cookie"].map((cookie) => cookie.replace(/;\s*domain=[^;]*/i, "").replace(/;\s*secure/i, ""));
    }
    return headers;
  }

  const server = createServer((req, res) => {
    const path = req.url ?? "/";
    if (path === prefix + DRIVER_PATH) {
      res.writeHead(200, { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" });
      res.end(driver.replaceAll("__STAGE_ORIGIN__", stageOf(req)));
      return;
    }
    if (prefix && !path.startsWith(prefix)) {
      res.writeHead(404, { "content-type": "text/plain" });
      res.end("Outside the product's path");
      return;
    }
    const upstream = request(
      { host: "127.0.0.1", port: productPort, method: req.method, path: path.slice(prefix.length) || "/", headers: upstreamHeaders(req) },
      (answer) => {
        const headers = downstreamHeaders(answer, stageOf(req));
        const type = String(answer.headers["content-type"] ?? "");
        if (!type.startsWith("text/html")) {
          res.writeHead(answer.statusCode ?? 502, headers);
          res.flushHeaders();
          answer.pipe(res);
          return;
        }
        const chunks = [];
        answer.on("data", (chunk) => chunks.push(chunk));
        answer.on("end", () => {
          const nonce = nonceOf(answer.headers["content-security-policy"]);
          const tag = `<script src="${prefix}${DRIVER_PATH}"${nonce ? ` nonce="${nonce}"` : ""}></script>`;
          const body = Buffer.from(inject(Buffer.concat(chunks).toString("utf8"), tag));
          delete headers["content-length"];
          delete headers.etag;
          headers["content-length"] = String(body.length);
          res.writeHead(answer.statusCode ?? 502, headers);
          res.end(body);
        });
      },
    );
    upstream.on("error", (error) => {
      if (!res.headersSent) res.writeHead(502, { "content-type": "text/plain" });
      res.end(`The product did not answer: ${error.message}`);
    });
    req.pipe(upstream);
  });

  server.on("upgrade", (req, socket, head) => {
    const upstream = connect(productPort, "127.0.0.1", () => {
      const headers = upstreamHeaders(req);
      headers.connection = "Upgrade";
      headers.upgrade = req.headers.upgrade ?? "websocket";
      const lines = [`${req.method} ${(req.url ?? "/").slice(prefix.length) || "/"} HTTP/1.1`];
      for (const [name, value] of Object.entries(headers)) {
        for (const one of Array.isArray(value) ? value : [value]) lines.push(`${name}: ${one}`);
      }
      upstream.write(lines.join("\r\n") + "\r\n\r\n");
      if (head.length > 0) upstream.write(head);
      upstream.pipe(socket);
      socket.pipe(upstream);
    });
    const close = () => {
      upstream.destroy();
      socket.destroy();
    };
    upstream.on("error", close);
    socket.on("error", close);
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, host, resolve);
  });
  return { port: server.address().port, close: () => new Promise((resolve) => server.close(resolve)), server };
}
