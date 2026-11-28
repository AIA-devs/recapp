import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { addIdea, board, castVote, removeVote } from "./store.js";

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT ?? 4870);
const host = process.env.HOST ?? "0.0.0.0";
const MAX_BODY_BYTES = 16 * 1024;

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

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new RangeError("That idea is too long");
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new RangeError("Send the idea as JSON");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new RangeError("Send the idea as a JSON object");
  return body;
}

// Visitors are told apart by a random id in a cookie; there are no accounts.
function visitorId(req, res) {
  const found = /(?:^|;\s*)visitor=([0-9a-f]{32})(?:;|$)/.exec(req.headers.cookie ?? "");
  if (found) return found[1];
  const id = randomBytes(16).toString("hex");
  res.setHeader("set-cookie", `visitor=${id}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`);
  return id;
}

// Each visitor may post POSTS_PER_WINDOW ideas per rolling minute. Kept in memory, so a restart resets it.
const POSTS_PER_WINDOW = 3;
const WINDOW_MS = 60 * 1000;
const recentPosts = new Map();

// Takes a slot and returns 0, or returns the seconds to wait when the visitor is out of slots.
// The slot is taken before the body is read so parallel requests cannot all slip through.
function reservePost(visitor) {
  const now = Date.now();
  for (const [id, times] of recentPosts) {
    if (times.every((time) => now - time >= WINDOW_MS)) recentPosts.delete(id);
  }
  const times = (recentPosts.get(visitor) ?? []).filter((time) => now - time < WINDOW_MS);
  if (times.length >= POSTS_PER_WINDOW) {
    recentPosts.set(visitor, times);
    return Math.ceil((times[0] + WINDOW_MS - now) / 1000);
  }
  times.push(now);
  recentPosts.set(visitor, times);
  return 0;
}

// A post that was rejected as invalid does not count against the visitor.
function releasePost(visitor) {
  recentPosts.get(visitor)?.pop();
}

async function handle(req, res) {
  const { pathname } = new URL(req.url, "http://localhost");

  if (req.method === "GET" && pathname === "/api/ideas") {
    return sendJson(res, 200, await board(visitorId(req, res)));
  }

  const vote = /^\/api\/ideas\/([0-9a-f]+)\/vote$/.exec(pathname);
  if ((req.method === "POST" || req.method === "DELETE") && vote) {
    const voter = visitorId(req, res);
    try {
      await (req.method === "POST" ? castVote : removeVote)(voter, vote[1]);
      return sendJson(res, 200, await board(voter));
    } catch (error) {
      if (error instanceof RangeError) return sendJson(res, 400, { error: error.message });
      throw error;
    }
  }

  if (req.method === "POST" && pathname === "/api/ideas") {
    const poster = visitorId(req, res);
    const wait = reservePost(poster);
    if (wait > 0) {
      res.setHeader("retry-after", String(wait));
      return sendJson(res, 429, { error: `You can post ${POSTS_PER_WINDOW} ideas per minute. Try again in ${wait} s.` });
    }
    try {
      return sendJson(res, 201, await addIdea(await readBody(req)));
    } catch (error) {
      releasePost(poster);
      if (error instanceof RangeError) return sendJson(res, 400, { error: error.message });
      throw error;
    }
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
    console.error(`Port ${port} is taken. Start the board on another one: PORT=4871 npm start`);
    process.exit(1);
  }
  throw error;
});

server.listen(port, host, () => {
  console.log(`Idea board is running at http://localhost:${port}`);
});
