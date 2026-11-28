const STORAGE_KEY = "hollow-oak:inbox";
const seedUrl = new URL("seed.json", import.meta.url);

export const STATUSES = ["open", "pending", "solved"];
export const PRIORITIES = ["urgent", "high", "normal", "low"];

let memory = null;

function readStored() {
  try {
    return sessionStorage.getItem(STORAGE_KEY) ?? memory;
  } catch {
    return memory;
  }
}

export async function saveInbox(inbox) {
  const text = JSON.stringify(inbox);
  try {
    sessionStorage.setItem(STORAGE_KEY, text);
  } catch {
    memory = text;
  }
}

export async function resetInbox() {
  const response = await fetch(seedUrl);
  if (!response.ok) throw new Error(`The seed could not be loaded (${response.status})`);
  const seed = await response.json();
  const offset = Date.now() - Date.parse(seed.capturedAt);
  const move = (at) => new Date(Date.parse(at) + offset).toISOString();
  await saveInbox({
    me: seed.me,
    team: seed.team,
    tickets: seed.tickets.map((ticket) => ({
      ...ticket,
      assignee: firstAssignee(ticket),
      messages: ticket.messages.map((message) => ({ ...message, at: move(message.at) })),
    })),
  });
}

function firstAssignee(ticket) {
  return ticket.messages.findLast((message) => message.from !== "customer")?.from ?? null;
}

function withAssignees(inbox) {
  for (const ticket of inbox.tickets) if (ticket.assignee === undefined) ticket.assignee = firstAssignee(ticket);
  return inbox;
}

export async function loadInbox() {
  let text = readStored();
  if (text === null) {
    await resetInbox();
    text = readStored();
  }
  return withAssignees(JSON.parse(text));
}

export const ANSWER_WITHIN = { urgent: 60, high: 4 * 60, normal: 24 * 60, low: 48 * 60 };

export function waitingMinutes(ticket, now) {
  const last = ticket.messages[ticket.messages.length - 1];
  if (ticket.status !== "open" || last.from !== "customer") return null;
  const limit = ANSWER_WITHIN[ticket.priority];
  const waited = now - Date.parse(last.at);
  return limit !== undefined && waited > limit * 60000 ? Math.floor(waited / 60000) : null;
}

export function summary(ticket, now = Date.now()) {
  const first = ticket.messages[0];
  const last = ticket.messages[ticket.messages.length - 1];
  const waiting = waitingMinutes(ticket, now);
  return {
    overdue: waiting !== null,
    waitingMinutes: waiting,
    id: ticket.id,
    subject: ticket.subject,
    customer: ticket.customer,
    status: ticket.status,
    priority: ticket.priority,
    assignee: ticket.assignee,
    createdAt: first.at,
    updatedAt: last.at,
    lastFrom: last.from,
    preview: last.text.length > 140 ? `${last.text.slice(0, 137)}...` : last.text,
    messages: ticket.messages.length,
  };
}

function matchesSearch(ticket, words) {
  if (!words.length) return true;
  const text = [ticket.subject, ticket.customer.name, ticket.customer.email, ...ticket.messages.map((message) => message.text)]
    .join("\n")
    .toLowerCase();
  return words.every((word) => text.includes(word));
}

export const VIEWS = ["mine", "unassigned"];

function inView(ticket, view, me) {
  if (view === "mine") return ticket.assignee === me;
  if (view === "unassigned") return !ticket.assignee;
  return true;
}

export function filterTickets(tickets, { q = "", status = "", priority = "", view = "", overdue = "", me = "", now = Date.now() }) {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const base = tickets.filter((ticket) => (!priority || ticket.priority === priority) && matchesSearch(ticket, words));
  const isOverdue = (ticket) => waitingMinutes(ticket, now) !== null;

  const tests = {
    status: (ticket, value) => !value || ticket.status === value,
    view: (ticket, value) => inView(ticket, value, me),
    overdue: (ticket, value) => !value || isOverdue(ticket),
  };
  const chosen = { status, view, overdue };
  const passing = (skip) => base.filter((ticket) => Object.keys(tests).every((name) => name === skip || tests[name](ticket, chosen[name])));

  const byStatus = passing("status");
  const counts = { all: byStatus.length };
  for (const name of STATUSES) counts[name] = byStatus.filter((ticket) => ticket.status === name).length;

  const byView = passing("view");
  const viewCounts = { all: byView.length };
  for (const name of VIEWS) viewCounts[name] = byView.filter((ticket) => inView(ticket, name, me)).length;

  const overdueCount = passing("overdue").filter(isOverdue).length;

  return { tickets: passing(null), counts, viewCounts, overdueCount };
}

export function byLatest(a, b) {
  return b.updatedAt.localeCompare(a.updatedAt);
}

export function overdueFirst(a, b) {
  if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
  return a.overdue ? b.waitingMinutes - a.waitingMinutes : byLatest(a, b);
}

export async function findTicket(id) {
  const inbox = await loadInbox();
  return { inbox, ticket: inbox.tickets.find((ticket) => String(ticket.id) === String(id)) ?? null };
}

export async function addReply(id, from, text) {
  const { inbox, ticket } = await findTicket(id);
  if (!ticket) return null;
  ticket.messages.push({ from, at: new Date().toISOString(), text });
  if (ticket.status === "open") ticket.status = "pending";
  await saveInbox(inbox);
  return ticket;
}

export async function setAssignee(id, assignee) {
  const { inbox, ticket } = await findTicket(id);
  if (!ticket) return null;
  if (assignee !== null && !inbox.team.some((member) => member.id === assignee)) {
    throw new RangeError("Assign the ticket to someone on the team");
  }
  ticket.assignee = assignee;
  await saveInbox(inbox);
  return ticket;
}

export async function setStatus(id, status) {
  const { inbox, ticket } = await findTicket(id);
  if (!ticket) return null;
  ticket.status = status;
  await saveInbox(inbox);
  return ticket;
}
