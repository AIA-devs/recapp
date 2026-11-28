import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadRequests, loadReviews, saveRequest } from "./store.js";
import { cleaningKinds, validateRequest } from "./public/validate.js";

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT ?? 4880);
const host = process.env.HOST ?? "0.0.0.0";

const pages = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/validate.js": ["validate.js", "text/javascript; charset=utf-8"],
  "/styles.css": ["styles.css", "text/css; charset=utf-8"],
  "/icon.svg": ["icon.svg", "image/svg+xml"],
};

function send(res, status, type, body) {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store" });
  res.end(body);
}

function sendJson(res, status, body) {
  send(res, status, "application/json; charset=utf-8", JSON.stringify(body));
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
}

function formatTime(iso) {
  return new Date(iso).toLocaleString("en-US", { timeZone: "America/New_York", dateStyle: "medium", timeStyle: "short" });
}

// The staff page: all requests, newest first.
function requestsPage(requests) {
  const rows = [...requests].reverse().map((r) => `
      <tr>
        <td>${escapeHtml(formatTime(r.createdAt))}</td>
        <td>${escapeHtml(r.name)}</td>
        <td>${escapeHtml(r.phone)}</td>
        <td>${escapeHtml(cleaningKinds[r.kind] ?? r.kind)}</td>
        <td class="comment">${escapeHtml(r.comment)}</td>
      </tr>`).join("");
  const table = rows
    ? `<table>
    <thead><tr><th>Received (New York time)</th><th>Name</th><th>Phone</th><th>Kind of cleaning</th><th>Comment</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>`
    : "<p>No requests yet.</p>";
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>Requests: Clean Home</title>
<link rel="icon" href="/icon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/styles.css">
<style>
  .requests { padding: 32px 0; }
  .requests table { width: 100%; border-collapse: collapse; }
  .requests th, .requests td { text-align: left; vertical-align: top; padding: 10px 12px; border-bottom: 1px solid var(--line); }
  .requests th { color: var(--muted); font-size: 14px; }
  .requests td { white-space: nowrap; }
  .requests td.comment { white-space: pre-wrap; min-width: 220px; }
</style>
</head>
<body>
<main class="wrap requests">
  <h1>Requests (${requests.length})</h1>
  ${table}
</main>
</body>
</html>`;
}

async function readJson(req, limit = 10_000) {
  let body = "";
  for await (const chunk of req) {
    body += chunk;
    if (body.length > limit) return undefined;
  }
  try {
    return JSON.parse(body);
  } catch {
    return undefined;
  }
}

async function handle(req, res) {
  const { pathname } = new URL(req.url, "http://localhost");

  if (req.method === "GET" && pathname === "/api/reviews") {
    return sendJson(res, 200, await loadReviews());
  }

  if (req.method === "GET" && pathname === "/requests") {
    return send(res, 200, "text/html; charset=utf-8", requestsPage(await loadRequests()));
  }

  if (req.method === "POST" && pathname === "/api/requests") {
    const { values, errors } = validateRequest(await readJson(req));
    if (Object.keys(errors).length) return sendJson(res, 400, { errors });
    if (!(await saveRequest(values))) {
      const phone = "We already have a request from this number. We will call you soon.";
      return sendJson(res, 400, { errors: { phone } });
    }
    return sendJson(res, 201, { name: values.name });
  }

  const page = pages[pathname];
  if (req.method === "GET" && page) {
    return send(res, 200, page[1], await readFile(join(root, "public", page[0])));
  }

  sendJson(res, 404, { error: "Not found" });
}

const server = createServer((req, res) => {
  handle(req, res).catch((error) => {
    console.error(error);
    if (!res.headersSent) sendJson(res, 500, { error: "Something went wrong" });
    else res.end();
  });
});

server.on("error", (error) => {
  if (error.code === "EADDRINUSE") {
    console.error(`Port ${port} is taken. Start the site on another one: PORT=4881 npm start`);
    process.exit(1);
  }
  throw error;
});

server.listen(port, host, () => {
  console.log(`The landing page is running at http://localhost:${port}`);
});
