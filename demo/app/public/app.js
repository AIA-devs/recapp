const form = document.getElementById("idea-form");
const list = document.getElementById("ideas");
const count = document.getElementById("idea-count");
const empty = document.getElementById("empty");
const formError = document.getElementById("form-error");
const loadError = document.getElementById("load-error");
const submit = form.querySelector("button[type=submit]");

const DAY = 24 * 60 * 60 * 1000;

function when(iso) {
  const age = Date.now() - new Date(iso).getTime();
  if (age < 60 * 1000) return "just now";
  if (age < 60 * 60 * 1000) return `${Math.floor(age / 60000)} min ago`;
  if (age < DAY) return `${Math.floor(age / 3600000)} h ago`;
  if (age < 2 * DAY) return "yesterday";
  if (age < 7 * DAY) return `${Math.floor(age / DAY)} days ago`;
  return new Date(iso).toLocaleDateString("en", { month: "short", day: "numeric" });
}

function initial(name) {
  const first = new Intl.Segmenter("en", { granularity: "grapheme" }).segment(name)[Symbol.iterator]().next().value;
  return first ? first.segment.toUpperCase() : "?";
}

function avatarColor(name) {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.codePointAt(0)) % 360;
  return `hsl(${hash} 55% 52%)`;
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function ideaCard(idea, fresh) {
  const item = element("li", fresh ? "idea fresh" : "idea");
  item.dataset.id = idea.id;
  const body = element("div", "idea-body");
  body.append(element("h3", null, idea.title));
  if (idea.details) body.append(element("p", null, idea.details));
  const meta = element("div", "meta");
  const avatar = element("span", "avatar", initial(idea.author));
  avatar.style.background = avatarColor(idea.author);
  avatar.setAttribute("aria-hidden", "true");
  meta.append(avatar, element("span", null, `${idea.author} · ${when(idea.createdAt)}`));
  body.append(meta);
  item.append(body);
  return item;
}

function render(ideas, freshId) {
  list.replaceChildren(...ideas.map((idea) => ideaCard(idea, idea.id === freshId)));
  count.textContent = ideas.length === 1 ? "1 idea" : `${ideas.length} ideas`;
  empty.hidden = ideas.length > 0;
}

async function load(freshId) {
  try {
    const response = await fetch("/api/ideas");
    if (!response.ok) throw new Error(`The board answered ${response.status}`);
    render(await response.json(), freshId);
    loadError.hidden = true;
  } catch {
    loadError.textContent = "Could not load the ideas. Is the server running?";
    loadError.hidden = false;
  }
}

function showError(message) {
  formError.textContent = message;
  formError.hidden = !message;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  if (data.title.trim() === "") {
    showError("Give your idea a title");
    form.title.focus();
    return;
  }
  submit.disabled = true;
  try {
    const response = await fetch("/api/ideas", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
    });
    const answer = await response.json();
    if (!response.ok) {
      showError(answer.error);
      return;
    }
    showError("");
    form.reset();
    await load(answer.id);
  } catch {
    showError("Could not reach the board. Is the server running?");
  } finally {
    submit.disabled = false;
  }
});

load();
