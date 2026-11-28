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
      messages: ticket.messages.map((message) => ({ ...message, at: move(message.at) })),
    })),
  });
}

export async function loadInbox() {
  try {
    return JSON.parse(await readFile(dataFile, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await resetInbox();
    return JSON.parse(await readFile(dataFile, "utf8"));
  }
}

export function summary(ticket) {
  const first = ticket.messages[0];
  const last = ticket.messages[ticket.messages.length - 1];
  return {
    id: ticket.id,
    subject: ticket.subject,
    customer: ticket.customer,
    status: ticket.status,
    priority: ticket.priority,
    createdAt: first.at,
    updatedAt: last.at,
    lastFrom: last.from,
    preview: last.text.length > 140 ? `${last.text.slice(0, 137)}...` : last.text,
    messages: ticket.messages.length,
  };
}

export function byLatest(a, b) {
  return b.updatedAt.localeCompare(a.updatedAt);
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

export async function setStatus(id, status) {
  const { inbox, ticket } = await findTicket(id);
  if (!ticket) return null;
  ticket.status = status;
  await saveInbox(inbox);
  return ticket;
}
