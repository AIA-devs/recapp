import { avatar, el, loadTeam, look, LOOK_KEY, priorityTag, statusPill, timeAgo } from "./common.js";

const list = document.getElementById("tickets");
const summaryLine = document.getElementById("summary");
const error = document.getElementById("error");

function previewAuthor(ticket, team) {
  if (ticket.lastFrom === "customer") return ticket.customer.name.split(" ")[0];
  if (ticket.lastFrom === team.me) return "You";
  return team.byId[ticket.lastFrom]?.name.split(" ")[0] ?? "Team";
}

function waited(minutes) {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? "day" : "days"}`;
}

function ticketRow(ticket, team) {
  const item = el("li");
  const row = el("a", `ticket-row priority-edge-${ticket.priority}`);
  row.href = `tickets/${ticket.id}`;

  const main = el("div", "ticket-main");
  const title = el("div", "ticket-title");
  title.append(el("span", "ticket-id", `#${ticket.id}`), el("span", "ticket-subject", ticket.subject));
  const preview = el("div", "ticket-preview");
  preview.append(el("strong", "", `${previewAuthor(ticket, team)}: `), document.createTextNode(ticket.preview));
  if (ticket.overdue) {
    const badge = el("span", "overdue-badge", `Overdue · waiting ${waited(ticket.waitingMinutes)}`);
    badge.title = "The customer has been waiting longer than our answer time for this priority";
    title.append(badge);
    row.classList.add("is-overdue");
  }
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

  const assignee = el("div", "ticket-assignee");
  const owner = team.byId[ticket.assignee];
  if (owner) {
    assignee.title = owner.name;
    if (look() === "names") assignee.append(avatar(owner.name, "small"), el("span", "assignee-name", owner.name.split(" ")[0]));
    else assignee.append(avatar(owner.name, "small"), el("span", "visually-hidden", owner.name));
  } else {
    assignee.append(el("span", "unassigned", "—"), el("span", "visually-hidden", "Unassigned"));
  }

  row.append(main, customer, status, priority, assignee, updated);
  item.append(row);
  return item;
}

const form = document.getElementById("filters");
const searchBox = document.getElementById("q");
const prioritySelect = document.getElementById("priority");
const empty = document.getElementById("empty");
const STATUS_TABS = [["", "All", "all"], ["open", "Open", "open"], ["pending", "Pending", "pending"], ["solved", "Solved", "solved"]];
const VIEW_TABS = [["", "All tickets", "all"], ["mine", "Mine", "mine"], ["unassigned", "Unassigned", "unassigned"]];
const groups = [
  { element: document.getElementById("tabs"), field: "status", tabs: STATUS_TABS },
  { element: document.getElementById("views"), field: "view", tabs: VIEW_TABS },
  { element: document.getElementById("flags"), field: "overdue", tabs: [["1", "Overdue", "overdue"]], toggle: true },
];

let filters = { q: "", status: "", priority: "", view: "", overdue: "" };
let team;
let latest = 0;
let timer;

function readUrl() {
  const params = new URLSearchParams(location.search);
  const pick = (name, allowed) => (allowed.includes(params.get(name)) ? params.get(name) : "");
  return {
    q: params.get("q") ?? "",
    status: pick("status", ["open", "pending", "solved"]),
    priority: pick("priority", ["urgent", "high", "normal", "low"]),
    view: pick("view", ["mine", "unassigned"]),
    overdue: pick("overdue", ["1"]),
  };
}

function queryString() {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) if (value.trim()) params.set(name, value.trim());
  return params.toString();
}

function renderTabs(counts = {}) {
  for (const { element, field, tabs, toggle } of groups) {
    element.replaceChildren(
      ...tabs.map(([value, label, key]) => {
        const tab = el("button", `tab tab-${field}`, label);
        tab.type = "button";
        tab.setAttribute("aria-pressed", String(filters[field] === value));
        tab.append(el("span", "tab-count", counts[field] ? String(counts[field][key]) : ""));
        tab.addEventListener("click", () => {
          if (filters[field] === value && !toggle) return;
          filters[field] = filters[field] === value ? "" : value;
          update(true);
        });
        return tab;
      }),
    );
  }
}

async function loadTickets() {
  const request = ++latest;
  try {
    team ??= await loadTeam();
    const query = queryString();
    const response = await fetch(`api/tickets${query ? `?${query}` : ""}`);
    if (!response.ok) throw new Error(String(response.status));
    const { tickets, counts, viewCounts, overdueCount } = await response.json();
    if (request !== latest) return;
    error.hidden = true;
    renderTabs({ status: counts, view: viewCounts, overdue: { overdue: overdueCount } });
    summaryLine.textContent = `${tickets.length} ${tickets.length === 1 ? "ticket" : "tickets"}${query ? " found" : ""}`;
    list.replaceChildren(...tickets.map((ticket) => ticketRow(ticket, team)));
    empty.hidden = tickets.length > 0;
  } catch {
    if (request !== latest) return;
    summaryLine.textContent = "";
    error.hidden = false;
  }
}

function update(push) {
  const query = queryString();
  const url = `${location.pathname}${query ? `?${query}` : ""}`;
  if (url !== location.pathname + location.search) history[push ? "pushState" : "replaceState"](null, "", url);
  loadTickets();
}

function showFilters() {
  searchBox.value = filters.q;
  prioritySelect.value = filters.priority;
}

searchBox.addEventListener("input", () => {
  filters.q = searchBox.value;
  clearTimeout(timer);
  timer = setTimeout(() => update(false), 200);
});
prioritySelect.addEventListener("change", () => {
  filters.priority = prioritySelect.value;
  update(true);
});
form.addEventListener("submit", (event) => {
  event.preventDefault();
  clearTimeout(timer);
  filters.q = searchBox.value;
  update(false);
});
document.getElementById("clear").addEventListener("click", () => {
  filters = { q: "", status: "", priority: "", view: "", overdue: "" };
  showFilters();
  update(true);
});
window.addEventListener("popstate", () => {
  filters = readUrl();
  showFilters();
  loadTickets();
});

function showLook() {
  document.body.classList.toggle("look-names", look() === "names");
  document.body.classList.toggle("look-amber", look() === "amber");
}

window.addEventListener("storage", (event) => {
  if (event.key !== LOOK_KEY && event.key !== null) return;
  showLook();
  loadTickets();
});

filters = readUrl();
showFilters();
showLook();
renderTabs();
loadTickets();
