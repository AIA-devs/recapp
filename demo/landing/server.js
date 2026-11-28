import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadReviews } from "./store.js";

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT ?? 4880);
const host = process.env.HOST ?? "0.0.0.0";

const pages = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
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

async function handle(req, res) {
  const { pathname } = new URL(req.url, "http://localhost");

  if (req.method === "GET" && pathname === "/api/reviews") {
    return sendJson(res, 200, await loadReviews());
  }

  const page = pages[pathname];
  if (req.method === "GET" && page) {
    return send(res, 200, page[1], await readFile(join(root, "public", page[0])));
  }

  sendJson(res, 404, { error: "Не найдено" });
}

const server = createServer((req, res) => {
  handle(req, res).catch((error) => {
    console.error(error);
    if (!res.headersSent) sendJson(res, 500, { error: "Что-то пошло не так" });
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
