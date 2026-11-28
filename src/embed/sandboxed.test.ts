import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { chromium, type Browser } from "playwright";
import { DriverFailure, type Step } from "./protocol.js";
import { noBrowser, openStage, type Stage } from "./testing.js";

const STAGE_SANDBOX = "allow-scripts allow-same-origin allow-forms allow-modals";

const FORM = `<!doctype html><html><head><title>Request</title><style>label,input,select,textarea{display:block}</style></head><body>
<form id="f">
  <label for="phone">Phone</label><input id="phone" type="tel" value="123-456-7890">
  <label for="name">Name</label><input id="name">
  <label for="note">Note</label><textarea id="note">An old note</textarea>
  <label for="kind">Kind</label><select id="kind"><option value="standard">Standard cleaning</option><option value="deep">Deep cleaning</option><option value="renovation" disabled>After renovation</option></select>
  <label><input id="gift" type="checkbox"> Gift wrap</label>
  <div id="rich" contenteditable="true" aria-label="Message">Old message</div>
  <label for="count">Count</label><input id="count" type="number" value="2">
  <label for="stuck">Stubborn</label><input id="stuck" value="stays" oninput="if (this.value === '') this.value = 'stays'">
  <label for="shout">Shouting</label><input id="shout" value="OLD" oninput="this.value = this.value.toUpperCase()">
  <button type="submit">Send</button>
</form>
<p id="result"></p>
<label for="photo">Photo</label><input id="photo" type="file">
<button type="button" onclick="document.getElementById('photo').click()">Upload a photo</button>
<label for="day">Day</label><input id="day" type="date">
<style>.menu .drop{display:none}.menu:hover .drop{display:block}</style>
<div class="menu"><span>More</span><ul class="drop"><li>Hidden item</li></ul></div>
<button type="button" id="plain" onmouseenter="this.dataset.over = 'yes'">Plain button</button>
<a href="/about">About us</a>
<a href="https://example.test/elsewhere">Our partner</a>
<a href="tel:+12125550147">Call us</a>
<form id="away" action="https://example.test/pay"><label for="card">Card</label><input id="card"><button>Pay elsewhere</button></form>
<script>
  window.heard_ = [];
  for (const id of ["phone", "name", "kind"]) {
    for (const type of ["focus", "blur", "input", "change", "keydown"]) document.getElementById(id).addEventListener(type, () => window.heard_.push(id + ":" + type));
  }
  document.getElementById("f").addEventListener("submit", (event) => {
    event.preventDefault();
    document.getElementById("result").textContent = [document.getElementById("phone").value, document.getElementById("name").value, document.getElementById("kind").value].join(" | ");
  });
</script></body></html>`;

function step(text: string, action: Step["action"], extra: Partial<Step> = {}): Step {
  return { text, action, find: "", role: "", query: "", value: "", ...extra };
}

let browser: Browser;
let product: Server;
let stage: Stage;

async function act(text: string, action: Step["action"], extra: Partial<Step> = {}, pace: "show" | "fast" = "fast") {
  return stage.link.send("act", { step: step(text, action, extra), pace });
}

async function heard(): Promise<string[]> {
  return stage.peek<string[]>("window.heard_.splice(0)");
}

function valueOf(id: string): Promise<string> {
  return stage.peek<string>(`document.getElementById(${JSON.stringify(id)}).value`);
}

function textOf(id: string): Promise<string> {
  return stage.peek<string>(`document.getElementById(${JSON.stringify(id)}).innerText`);
}

before(async () => {
  if (noBrowser) return;
  product = createServer((req, res) => {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(req.url === "/about" ? "<!doctype html><title>About</title><h1>About us</h1>" : FORM);
  });
  await new Promise<void>((resolve) => product.listen(0, "127.0.0.1", resolve));
  browser = await chromium.launch({ headless: true });
  stage = await openStage(`http://127.0.0.1:${(product.address() as AddressInfo).port}/`, browser, { sandbox: STAGE_SANDBOX });
  await stage.open("/");
});

after(async () => {
  if (noBrowser) return;
  await stage.close();
  await browser.close();
  product.closeAllConnections();
  await new Promise((resolve) => product.close(resolve));
});

test("the frame of the stage, as the player makes it, is not allowed to take the focus by itself", { skip: noBrowser }, async () => {
  const took = await stage.peek<boolean>(`(() => {
    const field = document.getElementById("name");
    field.focus();
    return document.activeElement === field;
  })()`);
  assert.equal(took, false);
});

test("a fill replaces what the field holds, twice in a row, without the focus", { skip: noBrowser }, async () => {
  await heard();
  await act("Types a wrong phone", "fill", { find: "label", query: "Phone", value: "555-0147" }, "show");
  assert.equal(await valueOf("phone"), "555-0147");
  await act("Types the right phone", "fill", { find: "label", query: "Phone", value: "212-555-0147" }, "show");
  assert.equal(await valueOf("phone"), "212-555-0147");
  const typed = stage.events.filter((event) => event.event === "typed").map((event) => (event.event === "typed" ? event.key : ""));
  assert.deepEqual(typed, ["Backspace", ..."555-0147", "Backspace", ..."212-555-0147"]);
  const events = await heard();
  assert.equal(events.filter((one) => one === "phone:keydown").length, 20);
  assert.equal(events.filter((one) => one === "phone:input").length, 22);
  assert.equal(events.filter((one) => one === "phone:change").length, 2);
  assert.equal(events.filter((one) => one === "phone:focus").length, 1);
});

test("a long text and an editable block are replaced too", { skip: noBrowser }, async () => {
  await act("Writes a note", "fill", { find: "label", query: "Note", value: "Two\nlines" });
  assert.equal(await valueOf("note"), "Two\nlines");
  await act("Writes a message", "fill", { find: "label", query: "Message", value: "A new message" });
  assert.equal(await textOf("rich"), "A new message");
  assert.equal(await stage.peek('document.getElementById("rich").childNodes.length'), 1);
});

test("a field that does not end with the wanted text fails the step, and one the page rewrites ends as the page decided", { skip: noBrowser }, async () => {
  const failed = (pattern: RegExp) => (error: unknown) => error instanceof DriverFailure && error.code === "failed" && pattern.test(error.message);
  await act("Types a number", "fill", { find: "label", query: "Count", value: "15" });
  assert.equal(await valueOf("count"), "15");
  await assert.rejects(act("Types letters into a number", "fill", { find: "label", query: "Count", value: "many" }), failed(/did not take the text/));
  await assert.rejects(act("Types into a field that fills itself again", "fill", { find: "label", query: "Stubborn", value: "new" }), failed(/could not be emptied.*"stays"/));
  await act("Types into a field that shouts", "fill", { find: "label", query: "Shouting", value: "quiet words" });
  assert.equal(await valueOf("shout"), "QUIET WORDS");
});

test("moving on tells the field that was left, and keys go to the field the driver is in", { skip: noBrowser }, async () => {
  await heard();
  await act("Types the name", "fill", { find: "label", query: "Name", value: "Ann" });
  assert.deepEqual((await heard()).filter((one) => /^(phone|name):(focus|blur)/.test(one)), ["name:focus"]);
  await act("Presses a letter", "press", { value: "a" });
  await act("Presses Backspace", "press", { value: "Backspace" });
  await act("Presses a sign", "press", { value: "!" });
  assert.equal(await valueOf("name"), "Ann!");
  await act("Presses Backspace", "press", { value: "Backspace" });
  await act("Goes back with Shift and Tab", "press", { value: "Shift+Tab" });
  assert.deepEqual((await heard()).filter((one) => /focus|blur/.test(one)), ["name:blur", "phone:focus"]);
  await act("Presses a digit", "press", { value: "9" });
  assert.equal(await valueOf("phone"), "212-555-01479");
  await act("Presses Backspace", "press", { value: "Backspace" });
});

test("a list is chosen from, a box is ticked and Enter sends the form, all without the focus", { skip: noBrowser }, async () => {
  const chosen = await act("Chooses the deep cleaning", "select", { find: "label", query: "Kind", value: "Deep cleaning" });
  assert.equal(chosen.chosen, "Deep cleaning");
  assert.equal(await valueOf("kind"), "deep");
  await act("Ticks the gift wrap", "click", { find: "label", query: "Gift wrap" });
  assert.equal(await stage.peek<boolean>('document.getElementById("gift").checked'), true);
  await act("Clicks the name", "click", { find: "label", query: "Name" });
  await act("Presses Enter", "press", { value: "Enter" });
  assert.equal(await textOf("result"), "212-555-0147 | Ann | deep");
});

test("a click on a native list says that nothing opened and gives the list to draw", { skip: noBrowser }, async () => {
  const options = [
    { value: "standard", label: "Standard cleaning", disabled: false, selected: false },
    { value: "deep", label: "Deep cleaning", disabled: false, selected: true },
    { value: "renovation", label: "After renovation", disabled: true, selected: false },
  ];
  const found = await stage.link.send("find", { target: { find: "label", role: "", query: "Kind" } });
  assert.deepEqual(found.options, ["Standard cleaning", "Deep cleaning", "After renovation"]);
  assert.deepEqual(found.list?.options, options);
  const clicked = await act("Opens the list", "click", { find: "label", query: "Kind" });
  assert.equal(clicked.limit?.kind, "native-list");
  assert.match(clicked.limit?.text ?? "", /cannot open a native list of options, so nothing opened/);
  assert.deepEqual(clicked.limit?.list?.options, options);
  assert.equal(clicked.limit?.list?.chosen, "Deep cleaning");
  assert.deepEqual(clicked.limit?.list?.box, found.box);
  assert.deepEqual(clicked.list, clicked.limit?.list);
  assert.equal(await valueOf("kind"), "deep");
  const seen = await stage.link.send("look", {});
  assert.equal(seen.limit?.kind, "native-list");
  assert.match(seen.aria, /- combobox "Kind"(?: \[focused\])?: Deep cleaning \[options: Standard cleaning \| Deep cleaning \| After renovation \(cannot be chosen\)\]/);
  assert.equal((await stage.link.send("look", {})).limit, null);
  const byLabel = await act("Clicks the word beside the list", "click", { find: "css", query: "label[for=kind]" });
  assert.equal(byLabel.limit, null);
  assert.equal(byLabel.list?.chosen, "Deep cleaning");
  const bySpace = await act("Presses Space on the list", "press", { value: "Space" });
  assert.equal(bySpace.limit?.kind, "native-list");
  assert.deepEqual(bySpace.limit?.list?.options, options);
  const byArrow = await act("Presses the arrow up", "press", { value: "ArrowUp" });
  assert.equal(byArrow.limit, null);
  assert.equal(byArrow.list?.chosen, "Standard cleaning");
  assert.equal(await valueOf("kind"), "standard");
  const chosen = await act("Chooses the deep cleaning", "select", { find: "label", query: "Kind", value: "deep" });
  assert.equal(chosen.limit, null);
  assert.equal(chosen.list?.chosen, "Deep cleaning");
  assert.equal((await stage.link.send("look", {})).limit, null);
});

test("a file dialog, a picker of the browser and a menu that opens under the pointer are named as not done", { skip: noBrowser }, async () => {
  const onField = await act("Clicks the file field", "click", { find: "css", query: "#photo" });
  assert.equal(onField.limit?.kind, "file-dialog");
  assert.match(onField.limit?.text ?? "", /cannot open the file dialog/);
  const byButton = await act("Presses the upload button", "click", { find: "role", role: "button", query: "Upload a photo" });
  assert.equal(byButton.limit?.kind, "file-dialog");
  const byLabel = await act("Clicks the word Photo", "click", { find: "css", query: "label[for=photo]" });
  assert.equal(byLabel.limit?.kind, "file-dialog");
  await assert.rejects(act("Puts a file in", "fill", { find: "label", query: "Photo", value: "cat.png" }), (error: unknown) => error instanceof DriverFailure && error.code === "unsupported" && /file/.test(error.message));
  const onDay = await act("Opens the calendar", "click", { find: "label", query: "Day" });
  assert.equal(onDay.limit?.kind, "picker");
  const filled = await act("Sets the day", "fill", { find: "label", query: "Day", value: "2026-12-24" });
  assert.equal(filled.limit, null);
  assert.equal(await valueOf("day"), "2026-12-24");
  const overMenu = await act("Points at the menu", "hover", { find: "text", query: "More" });
  assert.equal(overMenu.limit?.kind, "hover");
  assert.equal(await stage.peek('getComputedStyle(document.querySelector(".drop")).display'), "none");
  assert.equal((await stage.link.send("look", {})).limit?.kind, "hover");
  const overButton = await act("Points at a plain button", "hover", { find: "role", role: "button", query: "Plain button" });
  assert.equal(overButton.limit, null);
  assert.equal(await stage.peek('document.getElementById("plain").dataset.over'), "yes");
});

test("a click that would leave the product is refused before it is made", { skip: noBrowser }, async () => {
  const outside = (error: unknown): boolean => error instanceof DriverFailure && error.code === "outside-product";
  await assert.rejects(act("Follows the partner's link", "click", { find: "role", role: "link", query: "Our partner" }), outside);
  await assert.rejects(act("Calls", "click", { find: "role", role: "link", query: "Call us" }), outside);
  await assert.rejects(act("Pays elsewhere", "click", { find: "role", role: "button", query: "Pay elsewhere" }), outside);
  await act("Clicks the card", "click", { find: "label", query: "Card" });
  await assert.rejects(act("Presses Enter in a form that leads away", "press", { value: "Enter" }), outside);
  assert.equal((await stage.link.send("look", {})).url, "/");
  const ready = stage.next("ready");
  const inside = await act("Opens the page about us", "click", { find: "role", role: "link", query: "About us" });
  assert.equal(inside.navigating, true);
  assert.equal((await ready).event, "ready");
});
