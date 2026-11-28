import { avatar, el, fullTime, loadTeam, priorityTag, timeAgo } from "/common.js";

const id = location.pathname.split("/").pop();
const view = document.getElementById("ticket");
const error = document.getElementById("error");
const form = document.getElementById("reply-form");
const reply = document.getElementById("reply");
const replyError = document.getElementById("reply-error");
const statusSelect = document.getElementById("status");
const assigneeSelect = document.getElementById("assignee");
const saved = document.getElementById("saved");

let team;

function message(entry, ticket) {
  const fromCustomer = entry.from === "customer";
  const author = fromCustomer ? ticket.customer.name : team.byId[entry.from]?.name ?? "Hollow Oak team";
  const role = fromCustomer ? "Customer" : team.byId[entry.from]?.role ?? "Team";
  const item = el("li", `message ${fromCustomer ? "from-customer" : "from-team"}`);
  const head = el("div", "message-head");
  const who = el("div", "message-who");
  who.append(el("strong", "", entry.from === team.me ? `${author} (you)` : author), el("span", "", role));
  const time = el("time", "", timeAgo(entry.at));
  time.dateTime = entry.at;
  time.title = fullTime(entry.at);
  head.append(who, time);
  const bubble = el("div", "message-body");
  bubble.append(head, el("p", "message-text", entry.text));
  item.append(avatar(author), bubble);
  return item;
}

function render(ticket) {
  document.title = `#${ticket.id} ${ticket.subject} · Hollow Oak Support`;
  document.getElementById("number").textContent = `Ticket #${ticket.id}`;
  document.getElementById("subject").textContent = ticket.subject;
  const first = ticket.messages[0];
  document.getElementById("meta").textContent = `${ticket.customer.name} · opened ${timeAgo(first.at)}`;
  document.getElementById("messages").replaceChildren(...ticket.messages.map((entry) => message(entry, ticket)));
  document.getElementById("reply-label").textContent = `Reply to ${ticket.customer.name.split(" ")[0]}`;
  statusSelect.value = ticket.status;
  assigneeSelect.value = ticket.assignee ?? "";
  document.getElementById("priority").replaceChildren(priorityTag(ticket.priority));
  const customer = document.getElementById("customer");
  const email = el("a", "", ticket.customer.email);
  email.href = `mailto:${ticket.customer.email}`;
  customer.replaceChildren(el("span", "customer-name", ticket.customer.name), email);
  document.getElementById("created").textContent = fullTime(first.at);
  document.getElementById("count").textContent = String(ticket.messages.length);
  view.hidden = false;
}

function showSaved() {
  saved.hidden = false;
  clearTimeout(showSaved.timer);
  showSaved.timer = setTimeout(() => (saved.hidden = true), 1800);
}

async function post(path, body) {
  const response = await fetch(`/api/tickets/${id}/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error ?? "Something went wrong, try again");
  return data;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  replyError.hidden = true;
  if (!reply.value.trim()) {
    replyError.textContent = "Write a reply first";
    replyError.hidden = false;
    reply.focus();
    return;
  }
  try {
    render(await post("replies", { text: reply.value }));
    reply.value = "";
  } catch (failure) {
    replyError.textContent = failure.message;
    replyError.hidden = false;
  }
});

statusSelect.addEventListener("change", async () => {
  try {
    render(await post("status", { status: statusSelect.value }));
    showSaved();
  } catch (failure) {
    error.textContent = failure.message;
    error.hidden = false;
  }
});

assigneeSelect.addEventListener("change", async () => {
  try {
    render(await post("assignee", { assignee: assigneeSelect.value || null }));
    showSaved();
  } catch (failure) {
    error.textContent = failure.message;
    error.hidden = false;
  }
});

async function load() {
  try {
    team = await loadTeam();
    const options = team.team.map((member) => {
      const option = el("option", "", member.id === team.me ? `${member.name} (you)` : member.name);
      option.value = member.id;
      return option;
    });
    const none = el("option", "", "Unassigned");
    none.value = "";
    assigneeSelect.replaceChildren(none, ...options);
    const response = await fetch(`/api/tickets/${id}`);
    if (response.status === 404) throw new Error(`There is no ticket #${id}.`);
    if (!response.ok) throw new Error("Couldn't load the ticket. Reload the page to try again.");
    render(await response.json());
  } catch (failure) {
    error.textContent = failure.message;
    error.hidden = false;
  }
}

load();
