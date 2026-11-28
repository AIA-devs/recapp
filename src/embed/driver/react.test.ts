import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { chromium, type Browser } from "playwright";
import { build } from "vite";
import { ROOT } from "../../e2e/paths.js";
import type { Step } from "../protocol.js";
import { noBrowser, openStage, type Stage } from "../testing.js";

const ENTRY = join(ROOT, "src", "embed", "driver", "controlled-form.entry.js");

const SOURCE = `
import { createElement as h, useState } from "react";
import { createRoot } from "react-dom/client";

function Form() {
  const [name, setName] = useState("Old name");
  const [code, setCode] = useState("");
  const [digits, setDigits] = useState("");
  const [note, setNote] = useState("");
  const [kind, setKind] = useState("standard");
  const [gift, setGift] = useState(false);
  const [speed, setSpeed] = useState("slow");
  const [day, setDay] = useState("");
  const [clicks, setClicks] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [sent, setSent] = useState(null);
  const [changes, setChanges] = useState([]);
  const [left, setLeft] = useState([]);
  const log = (entry) => setChanges((all) => [...all, entry]);
  const state = { name, code, digits, note, kind, gift, speed, day, clicks, hovered };
  const radio = (value, label) => h("label", null, h("input", { type: "radio", name: "speed", value, checked: speed === value, onChange: (event) => setSpeed(event.target.value) }), label);
  return h("form", { onSubmit: (event) => { event.preventDefault(); setSent(state); } },
    h("label", null, "Name", h("input", { value: name, onChange: (event) => { setName(event.target.value); log("name=" + event.target.value); }, onBlur: () => setLeft((all) => [...all, "name"]) })),
    h("label", null, "Promo code", h("input", { value: code, onChange: (event) => setCode(event.target.value.toUpperCase()) })),
    h("label", null, "Digits only", h("input", { value: digits, onChange: (event) => setDigits(event.target.value.replace(/\\D/g, "")) })),
    h("label", null, "Note", h("textarea", { value: note, onChange: (event) => setNote(event.target.value) })),
    h("label", null, "Kind", h("select", { value: kind, onChange: (event) => { setKind(event.target.value); log("kind=" + event.target.value); } },
      h("option", { value: "standard" }, "Standard cleaning"), h("option", { value: "deep" }, "Deep cleaning"), h("option", { value: "renovation" }, "After renovation"))),
    h("label", null, h("input", { type: "checkbox", checked: gift, onChange: (event) => setGift(event.target.checked) }), "Gift wrap"),
    radio("slow", "Slow delivery"), radio("fast", "Fast delivery"),
    h("label", null, "Day", h("input", { type: "date", value: day, onChange: (event) => setDay(event.target.value) })),
    h("button", { type: "button", onClick: () => setClicks((count) => count + 1), onMouseEnter: () => setHovered(true) }, "Count"),
    h("button", { type: "submit" }, "Send"),
    h("pre", { id: "state" }, JSON.stringify({ ...state, changes, left })),
    h("pre", { id: "sent" }, JSON.stringify(sent)));
}

createRoot(document.getElementById("root")).render(h(Form));
`;

interface FormState {
  name: string;
  code: string;
  digits: string;
  note: string;
  kind: string;
  gift: boolean;
  speed: string;
  day: string;
  clicks: number;
  hovered: boolean;
  changes: string[];
  left: string[];
}

function step(text: string, action: Step["action"], extra: Partial<Step> = {}): Step {
  return { text, action, find: "", role: "", query: "", value: "", ...extra };
}

let browser: Browser;
let product: Server;
let stage: Stage;
let open: Stage;
let sandboxed: Stage;

const WAYS = ["with the browser's editing commands", "without them, by setting the value", "in a frame that may not take the focus"] as const;
type Way = (typeof WAYS)[number];

async function bundle(): Promise<string> {
  const built = await build({
    root: ROOT,
    configFile: false,
    logLevel: "silent",
    define: { "process.env.NODE_ENV": JSON.stringify("production") },
    plugins: [
      {
        name: "controlled-form",
        resolveId: (id: string) => (id === ENTRY ? ENTRY : null),
        load: (id: string) => (id === ENTRY ? SOURCE : null),
      },
    ],
    build: { write: false, minify: false, lib: { entry: ENTRY, formats: ["iife"], name: "ControlledForm" } },
  });
  const outputs = Array.isArray(built) ? built : [built];
  for (const output of outputs) {
    if (!("output" in output)) continue;
    for (const chunk of output.output) if (chunk.type === "chunk") return chunk.code;
  }
  throw new Error("The form for the test was not built");
}

async function stateOf(): Promise<FormState> {
  return JSON.parse(await stage.peek<string>('document.getElementById("state").textContent')) as FormState;
}

async function sentOf(): Promise<FormState | null> {
  return JSON.parse(await stage.peek<string>('document.getElementById("sent").textContent')) as FormState | null;
}

function fieldOf(label: string, property: "value" | "checked"): Promise<string | boolean> {
  return stage.peek(`[...document.querySelectorAll("label")].find((one) => one.textContent.trim().startsWith(${JSON.stringify(label)})).querySelector("input, select, textarea").${property}`);
}

async function act(text: string, action: Step["action"], extra: Partial<Step> = {}): Promise<void> {
  await stage.link.send("act", { step: step(text, action, extra), pace: "fast" });
}

async function fresh(way: Way): Promise<void> {
  stage = way === "in a frame that may not take the focus" ? sandboxed : open;
  const ready = stage.next("ready");
  await stage.link.send("reload", { url: "/" });
  await ready;
  if (way === "without them, by setting the value") await stage.peek("(document.execCommand = () => false, true)");
  const focusable = await stage.peek<boolean>('(() => { const field = document.querySelector("textarea"); field.focus(); const took = document.activeElement === field; field.blur(); return took; })()');
  assert.equal(focusable, way !== "in a frame that may not take the focus");
}

before(async () => {
  if (noBrowser) return;
  const script = await bundle();
  product = createServer((req, res) => {
    if (req.url === "/form.js") {
      res.writeHead(200, { "content-type": "text/javascript; charset=utf-8" });
      res.end(script);
      return;
    }
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end('<!doctype html><html><head><title>Controlled</title><style>label{display:block}</style></head><body><div id="root"></div><script src="/form.js"></script></body></html>');
  });
  await new Promise<void>((resolve) => product.listen(0, "127.0.0.1", resolve));
  browser = await chromium.launch({ headless: true });
  const url = `http://127.0.0.1:${(product.address() as AddressInfo).port}/`;
  open = await openStage(url, browser);
  sandboxed = await openStage(url, browser, { sandbox: "allow-scripts allow-same-origin allow-forms allow-modals" });
  await open.open("/");
  await sandboxed.open("/");
  stage = open;
});

after(async () => {
  if (noBrowser) return;
  await open.close();
  await sandboxed.close();
  await browser.close();
  product.closeAllConnections();
  await new Promise((resolve) => product.close(resolve));
});

for (const way of WAYS) {
  test(`React hears a field cleared and typed into key by key, ${way}`, { skip: noBrowser }, async () => {
    await fresh(way);
    await act("Types the name", "fill", { find: "label", query: "Name", value: "Ann" });
    const state = await stateOf();
    assert.equal(state.name, "Ann");
    assert.deepEqual(state.changes, ["name=", "name=A", "name=An", "name=Ann"]);
    assert.equal(await fieldOf("Name", "value"), "Ann");
  });

  test(`a field whose value React rewrites or refuses ends as React decided, ${way}`, { skip: noBrowser }, async () => {
    await fresh(way);
    await act("Types the code", "fill", { find: "label", query: "Promo code", value: "spring-26" });
    await act("Types digits and letters", "fill", { find: "label", query: "Digits only", value: "a1b2c3" });
    await act("Writes a note", "fill", { find: "label", query: "Note", value: "Two\nlines" });
    const state = await stateOf();
    assert.equal(state.code, "SPRING-26");
    assert.equal(state.digits, "123");
    assert.equal(state.note, "Two\nlines");
    assert.equal(await fieldOf("Promo code", "value"), "SPRING-26");
    assert.equal(await fieldOf("Digits only", "value"), "123");
  });

  test(`keys pressed one at a time reach React, and leaving a field tells it, ${way}`, { skip: noBrowser }, async () => {
    await fresh(way);
    await act("Clicks the name", "click", { find: "label", query: "Name" });
    await act("Presses a letter", "press", { value: "!" });
    await act("Presses Backspace", "press", { value: "Backspace" });
    await act("Presses Backspace again", "press", { value: "Backspace" });
    assert.equal((await stateOf()).name, "Old nam");
    await act("Goes to the next field", "press", { value: "Tab" });
    assert.deepEqual((await stateOf()).left, ["name"]);
    await act("Types the code", "fill", { find: "label", query: "Promo code", value: "x" });
    await act("Presses Enter", "press", { value: "Enter" });
    const sent = await sentOf();
    assert.equal(sent?.name, "Old nam");
    assert.equal(sent?.code, "X");
  });

  test(`React hears a choice in a native list, a tick, a radio button and a date, ${way}`, { skip: noBrowser }, async () => {
    await fresh(way);
  await act("Chooses the deep cleaning", "select", { find: "label", query: "Kind", value: "Deep cleaning" });
  await act("Ticks the gift wrap", "click", { find: "label", query: "Gift wrap" });
  await act("Picks the fast delivery", "click", { find: "role", role: "radio", query: "Fast delivery" });
  await act("Sets the day", "fill", { find: "label", query: "Day", value: "2026-12-24" });
  let state = await stateOf();
  assert.equal(state.kind, "deep");
  assert.deepEqual(state.changes, ["kind=deep"]);
  assert.equal(state.gift, true);
  assert.equal(state.speed, "fast");
  assert.equal(state.day, "2026-12-24");
  assert.equal(await fieldOf("Kind", "value"), "deep");
  assert.equal(await stage.peek('document.querySelector("input[type=checkbox]").checked'), true);
  await act("Chooses by the value", "select", { find: "label", query: "Kind", value: "renovation" });
  await act("Takes the tick back", "click", { find: "role", role: "checkbox", query: "Gift wrap" });
  state = await stateOf();
  assert.equal(state.kind, "renovation");
  assert.equal(state.gift, false);
});

  test(`React hears clicks and the pointer coming over a button, and a form sent by its button, ${way}`, { skip: noBrowser }, async () => {
    await fresh(way);
  await act("Points at the counter", "hover", { find: "role", role: "button", query: "Count" });
  assert.equal((await stateOf()).hovered, true);
  await act("Counts", "click", { find: "role", role: "button", query: "Count" });
  await act("Counts again", "click", { find: "text", query: "Count" });
  assert.equal((await stateOf()).clicks, 2);
  await act("Sends", "click", { find: "role", role: "button", query: "Send" });
  const sent = await sentOf();
  assert.equal(sent?.clicks, 2);
  assert.equal(sent?.name, "Old name");
  });
}
