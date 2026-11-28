const lockersBox = document.getElementById("lockers");
const smsBox = document.getElementById("sms");

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function time(iso) {
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

async function showLockers() {
  const response = await fetch("/api/lockers");
  const lockers = await response.json();
  lockersBox.replaceChildren(
    ...lockers.map((locker) => {
      const card = element("article", "card locker");
      const free = locker.cells.filter((cell) => cell.free).length;
      const head = element("div", "locker-head");
      head.append(element("h3", "", `${locker.id} · ${locker.name}`), element("span", "pill", `${free} of ${locker.cells.length} free`));
      const grid = element("div", "cells");
      for (const cell of locker.cells) {
        const box = element("div", `cell size-${cell.size} ${cell.free ? "free" : "taken"}`);
        box.append(element("strong", "", cell.id), element("span", "", cell.free ? `${cell.size} · free` : `${cell.size} · taken`));
        grid.append(box);
      }
      card.append(head, grid);
      return card;
    }),
  );
}

async function showSms() {
  const response = await fetch("/api/sms");
  const messages = await response.json();
  if (messages.length === 0) {
    smsBox.replaceChildren(element("li", "empty", "No messages yet."));
    return;
  }
  smsBox.replaceChildren(
    ...messages.map((message) => {
      const item = element("li", "bubble");
      item.append(element("div", "bubble-meta", `To ${message.to} · ${time(message.at)}`), element("div", "bubble-text", message.text));
      return item;
    }),
  );
}

export function refresh() {
  return Promise.all([showLockers(), showSms()]);
}

refresh();
setInterval(refresh, 2000);
