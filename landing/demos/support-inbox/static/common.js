import "./api.js";

export const STATUS_LABELS = { open: "Open", pending: "Pending", solved: "Solved" };
export const PRIORITY_LABELS = { urgent: "Urgent", high: "High", normal: "Normal", low: "Low" };

const AVATAR_COLORS = ["#8a5a3b", "#2f6f73", "#5b5fc7", "#b4533c", "#3f7d4e", "#9a4f8c"];

export const LOOK_KEY = "recapp-staged-look";

export function look() {
  try {
    return localStorage.getItem(LOOK_KEY);
  } catch {
    return null;
  }
}

export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

export function avatar(name, size = "") {
  const node = el("span", `avatar ${size}`.trim(), initials(name));
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  node.style.background = AVATAR_COLORS[hash % AVATAR_COLORS.length];
  node.setAttribute("aria-hidden", "true");
  return node;
}

export function timeAgo(iso) {
  const minutes = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function fullTime(iso) {
  return new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export function statusPill(status) {
  return el("span", `pill status-${status}`, STATUS_LABELS[status] ?? status);
}

export function priorityTag(priority) {
  const tag = el("span", `priority priority-${priority}`);
  tag.append(el("span", "dot"), document.createTextNode(PRIORITY_LABELS[priority] ?? priority));
  return tag;
}

export async function loadTeam() {
  const response = await fetch("api/team");
  if (!response.ok) throw new Error(String(response.status));
  const { me, team } = await response.json();
  const byId = Object.fromEntries(team.map((member) => [member.id, member]));
  const current = byId[me];
  const slot = document.getElementById("me");
  if (slot && current) {
    const text = el("span", "me-text");
    text.append(el("strong", "", current.name), el("span", "", current.role));
    slot.replaceChildren(avatar(current.name), text);
  }
  return { me, team, byId };
}
