import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { loadLockers, loadParcels, loadSms } from "./store.js";

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT ?? 4890);
const host = process.env.HOST ?? "0.0.0.0";

const pages = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/styles.css": ["styles.css", "text/css; charset=utf-8"],
  "/icon.svg": ["icon.svg", "image/svg+xml"],
};

const OCCUPYING = new Set(["waiting"]);

function send(res, status, type, body) {
  res.writeHead(status, { "content-type": type, "cache-control": "no-store" });
  res.end(body);
}

function sendJson(res, status, body) {
  send(res, status, "application/json; charset=utf-8", JSON.stringify(body));
}

async function lockerView() {
  const [lockers, parcels] = await Promise.all([loadLockers(), loadParcels()]);
  const taken = new Set(parcels.filter((parcel) => OCCUPYING.has(parcel.status)).map((parcel) => parcel.cell));
  return lockers.map((locker) => ({
    id: locker.id,
    name: locker.name,
    cells: locker.cells.map((cell) => ({ ...cell, free: !taken.has(cell.id) })),
  }));
}

async function handle(req, res) {
  const { pathname } = new URL(req.url, "http://localhost");

  if (req.method === "GET" && pathname === "/api/lockers") {
    return sendJson(res, 200, await lockerView());
  }

  if (req.method === "GET" && pathname === "/api/sms") {
    const messages = await loadSms();
    return sendJson(res, 200, messages.slice().reverse());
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
    console.error(`Port ${port} is taken. Start Lockbox on another one: PORT=4891 npm start`);
    process.exit(1);
  }
  throw error;
});

server.listen(port, host, () => {
  console.log(`Lockbox is running at http://localhost:${port}`);
});
