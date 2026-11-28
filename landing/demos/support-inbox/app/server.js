import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { addReply, filterTickets, findTicket, loadInbox, overdueFirst, PRIORITIES, setAssignee, STATUSES, setStatus, summary, VIEWS } from "./store.js";

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT ?? 4860);
const host = process.env.HOST ?? "0.0.0.0";
const MAX_BODY_BYTES = 32 * 1024;

const pages = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/ticket.js": ["ticket.js", "text/javascript; charset=utf-8"],
  "/common.js": ["common.js", "text/javascript; charset=utf-8"],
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
    if (size > MAX_BODY_BYTES) throw new RangeError("That message is too long");
    chunks.push(chunk);
  }
  let body;
  try {
    body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new RangeError("Send the request as JSON");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new RangeError("Send the request as a JSON object");
  return body;
}

async function handle(req, res) {
  const { pathname, searchParams } = new URL(req.url, "http://localhost");

  if (req.method === "GET" && pathname === "/api/team") {
    const { me, team } = await loadInbox();
    return sendJson(res, 200, { me, team });
  }

  if (req.method === "GET" && pathname === "/api/tickets") {
    const { me, tickets } = await loadInbox();
    const status = searchParams.get("status") ?? "";
    const priority = searchParams.get("priority") ?? "";
    const view = searchParams.get("view") ?? "";
    if (view && !VIEWS.includes(view)) return sendJson(res, 400, { error: `View must be one of: ${VIEWS.join(", ")}` });
    if (status && !STATUSES.includes(status)) return sendJson(res, 400, { error: `Status must be one of: ${STATUSES.join(", ")}` });
    if (priority && !PRIORITIES.includes(priority)) return sendJson(res, 400, { error: `Priority must be one of: ${PRIORITIES.join(", ")}` });
    const overdue = searchParams.get("overdue") ?? "";
    if (overdue && overdue !== "1") return sendJson(res, 400, { error: "Overdue must be 1, or left out" });
    const now = Date.now();
    const found = filterTickets(tickets, { q: searchParams.get("q") ?? "", status, priority, view, overdue, me, now });
    return sendJson(res, 200, {
      tickets: found.tickets.map((ticket) => summary(ticket, now)).sort(overdueFirst),
      counts: found.counts,
      viewCounts: found.viewCounts,
      overdueCount: found.overdueCount,
    });
  }

  const ticketPath = /^\/api\/tickets\/(\d+)(?:\/(replies|status|assignee))?$/.exec(pathname);
  if (ticketPath) {
    const [, id, action] = ticketPath;
    try {
      if (req.method === "GET" && !action) {
        const { ticket } = await findTicket(id);
        return ticket ? sendJson(res, 200, ticket) : sendJson(res, 404, { error: "There is no such ticket" });
      }
      if (req.method === "POST" && action === "replies") {
        const body = await readBody(req);
        const text = typeof body.text === "string" ? body.text.trim() : "";
        if (!text) throw new RangeError("Write a reply first");
        const { me } = await loadInbox();
        const ticket = await addReply(id, me, text);
        return ticket ? sendJson(res, 201, ticket) : sendJson(res, 404, { error: "There is no such ticket" });
      }
      if (req.method === "POST" && action === "assignee") {
        const body = await readBody(req);
        if (body.assignee !== null && typeof body.assignee !== "string") throw new RangeError("Assign the ticket to someone on the team");
        const ticket = await setAssignee(id, body.assignee);
        return ticket ? sendJson(res, 200, ticket) : sendJson(res, 404, { error: "There is no such ticket" });
      }
      if (req.method === "POST" && action === "status") {
        const body = await readBody(req);
        if (!STATUSES.includes(body.status)) throw new RangeError(`Status must be one of: ${STATUSES.join(", ")}`);
        const ticket = await setStatus(id, body.status);
        return ticket ? sendJson(res, 200, ticket) : sendJson(res, 404, { error: "There is no such ticket" });
      }
    } catch (error) {
      if (error instanceof RangeError) return sendJson(res, 400, { error: error.message });
      throw error;
    }
  }

  if (req.method === "GET" && /^\/tickets\/\d+$/.test(pathname)) {
    return send(res, 200, "text/html; charset=utf-8", await readFile(join(root, "public", "ticket.html")));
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
    console.error(`Port ${port} is taken. Start the inbox on another one: PORT=4861 npm start`);
    process.exit(1);
  }
  throw error;
});

server.listen(port, host, () => {
  console.log(`The support inbox is running at http://localhost:${port}`);
});
