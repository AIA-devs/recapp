import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
export const dataFile = join(root, "data", "inbox.json");
const seedFile = join(root, "seed.json");

export const STATUSES = ["open", "pending", "solved"];
export const PRIORITIES = ["urgent", "high", "normal", "low"];

export async function saveInbox(inbox) {
  await mkdir(dirname(dataFile), { recursive: true });
  const temporary = `${dataFile}.tmp`;
  await writeFile(temporary, JSON.stringify(inbox, null, 2) + "\n");
  await rename(temporary, dataFile);
}

export async function resetInbox() {
  const seed = JSON.parse(await readFile(seedFile, "utf8"));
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

// A ticket starts with whoever on the team answered it last, or with nobody.
function firstAssignee(ticket) {
  return ticket.messages.findLast((message) => message.from !== "customer")?.from ?? null;
}

// An inbox file saved before assignments existed gets the same starting point as a reset.
function withAssignees(inbox) {
  // Only a missing field gets the default: null means someone unassigned the ticket on purpose.
  for (const ticket of inbox.tickets) if (ticket.assignee === undefined) ticket.assignee = firstAssignee(ticket);
  return inbox;
}

export async function loadInbox() {
  try {
    return withAssignees(JSON.parse(await readFile(dataFile, "utf8")));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await resetInbox();
    return withAssignees(JSON.parse(await readFile(dataFile, "utf8")));
  }
}

// How long a customer may wait for an answer, by priority, in minutes.
export const ANSWER_WITHIN = { urgent: 60, high: 4 * 60, normal: 24 * 60, low: 48 * 60 };

// Minutes the customer has been waiting past the limit's start, or null when the ticket is not overdue.
// Overdue means: open, the customer wrote last, and that message is older than the limit for the priority.
// It is worked out from the messages every time, never stored, so a reply clears it at once.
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

// Every search word must appear in the subject, the customer or the conversation.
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

// Tickets matching the search, priority, status, view and overdue filters, plus the numbers for the tabs.
// Each set of counts applies every filter except its own, so a tab shows what it would list.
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

// Overdue tickets first, the longest wait at the top; the rest, newest activity first.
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

// `assignee` is a team member's id, or null to leave the ticket unassigned.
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
