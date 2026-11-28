import { el, loadTeam, priorityTag, statusPill, timeAgo } from "/common.js";

const list = document.getElementById("tickets");
const summaryLine = document.getElementById("summary");
const error = document.getElementById("error");

function previewAuthor(ticket, team) {
  if (ticket.lastFrom === "customer") return ticket.customer.name.split(" ")[0];
  if (ticket.lastFrom === team.me) return "You";
  return team.byId[ticket.lastFrom]?.name.split(" ")[0] ?? "Team";
}

function ticketRow(ticket, team) {
  const item = el("li");
  const row = el("a", `ticket-row priority-edge-${ticket.priority}`);
  row.href = `/tickets/${ticket.id}`;

  const main = el("div", "ticket-main");
  const title = el("div", "ticket-title");
  title.append(el("span", "ticket-id", `#${ticket.id}`), el("span", "ticket-subject", ticket.subject));
  const preview = el("div", "ticket-preview");
  preview.append(el("strong", "", `${previewAuthor(ticket, team)}: `), document.createTextNode(ticket.preview));
  main.append(title, preview);

  const customer = el("div", "ticket-customer");
  customer.append(el("span", "customer-name", ticket.customer.name), el("span", "customer-email", ticket.customer.email));

  const updated = el("div", "ticket-updated");
  const time = el("time", "", timeAgo(ticket.updatedAt));
  time.dateTime = ticket.updatedAt;
  updated.append(time, el("span", "ticket-count", `${ticket.messages} ${ticket.messages === 1 ? "message" : "messages"}`));

  const status = el("div", "ticket-status");
  status.append(statusPill(ticket.status));
  const priority = el("div", "ticket-priority");
  priority.append(priorityTag(ticket.priority));

  row.append(main, customer, status, priority, updated);
  item.append(row);
  return item;
}

async function loadTickets() {
  try {
    const team = await loadTeam();
    const response = await fetch("/api/tickets");
    if (!response.ok) throw new Error(String(response.status));
    const tickets = await response.json();
    const open = tickets.filter((ticket) => ticket.status === "open").length;
    summaryLine.textContent = `${tickets.length} tickets · ${open} open`;
    list.replaceChildren(...tickets.map((ticket) => ticketRow(ticket, team)));
  } catch {
    summaryLine.textContent = "";
    error.hidden = false;
  }
}

loadTickets();
