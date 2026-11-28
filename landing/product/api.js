import { addReply, filterTickets, findTicket, loadInbox, overdueFirst, PRIORITIES, setAssignee, STATUSES, setStatus, summary, VIEWS } from "./store.js";

const appRoot = new URL("./", import.meta.url);
const MAX_BODY_BYTES = 32 * 1024;
const nativeFetch = globalThis.fetch.bind(globalThis);

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

function readBody(raw) {
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) throw new RangeError("That message is too long");
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    throw new RangeError("Send the request as JSON");
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new RangeError("Send the request as a JSON object");
  return body;
}

async function handle(method, pathname, searchParams, raw) {
  if (method === "GET" && pathname === "/api/team") {
    const { me, team } = await loadInbox();
    return json(200, { me, team });
  }

  if (method === "GET" && pathname === "/api/tickets") {
    const { me, tickets } = await loadInbox();
    const status = searchParams.get("status") ?? "";
    const priority = searchParams.get("priority") ?? "";
    const view = searchParams.get("view") ?? "";
    if (view && !VIEWS.includes(view)) return json(400, { error: `View must be one of: ${VIEWS.join(", ")}` });
    if (status && !STATUSES.includes(status)) return json(400, { error: `Status must be one of: ${STATUSES.join(", ")}` });
    if (priority && !PRIORITIES.includes(priority)) return json(400, { error: `Priority must be one of: ${PRIORITIES.join(", ")}` });
    const overdue = searchParams.get("overdue") ?? "";
    if (overdue && overdue !== "1") return json(400, { error: "Overdue must be 1, or left out" });
    const now = Date.now();
    const found = filterTickets(tickets, { q: searchParams.get("q") ?? "", status, priority, view, overdue, me, now });
    return json(200, {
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
      if (method === "GET" && !action) {
        const { ticket } = await findTicket(id);
        return ticket ? json(200, ticket) : json(404, { error: "There is no such ticket" });
      }
      if (method === "POST" && action === "replies") {
        const body = readBody(raw);
        const text = typeof body.text === "string" ? body.text.trim() : "";
        if (!text) throw new RangeError("Write a reply first");
        const { me } = await loadInbox();
        const ticket = await addReply(id, me, text);
        return ticket ? json(201, ticket) : json(404, { error: "There is no such ticket" });
      }
      if (method === "POST" && action === "assignee") {
        const body = readBody(raw);
        if (body.assignee !== null && typeof body.assignee !== "string") throw new RangeError("Assign the ticket to someone on the team");
        const ticket = await setAssignee(id, body.assignee);
        return ticket ? json(200, ticket) : json(404, { error: "There is no such ticket" });
      }
      if (method === "POST" && action === "status") {
        const body = readBody(raw);
        if (!STATUSES.includes(body.status)) throw new RangeError(`Status must be one of: ${STATUSES.join(", ")}`);
        const ticket = await setStatus(id, body.status);
        return ticket ? json(200, ticket) : json(404, { error: "There is no such ticket" });
      }
    } catch (error) {
      if (error instanceof RangeError) return json(400, { error: error.message });
      throw error;
    }
  }

  return json(404, { error: "Not found" });
}

export async function answer(request) {
  const { pathname, searchParams } = new URL(request.url);
  try {
    return await handle(request.method, `/${pathname.slice(appRoot.pathname.length)}`, searchParams, await request.text());
  } catch (error) {
    console.error(error);
    return json(500, { error: "Something went wrong" });
  }
}

function isApi(url) {
  return url.origin === appRoot.origin && url.pathname.startsWith(`${appRoot.pathname}api/`);
}

globalThis.fetch = function fetch(input, init) {
  const url = new URL(input instanceof Request ? input.url : String(input), document.baseURI);
  return isApi(url) ? answer(input instanceof Request ? input : new Request(url, init)) : nativeFetch(input, init);
};
