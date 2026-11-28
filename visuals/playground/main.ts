import { createViz, listSteps, validateScene, type Viz, type StepInfo } from "../src/index.js";
import { clockOf } from "../src/runtime/viz.js";

const modules = { ...import.meta.glob("../examples/*.json", { eager: true, import: "default" }), ...import.meta.glob("../test/fixtures/pipeline/*.json", { eager: true, import: "default" }), ...import.meta.glob("../test/fixtures/table/*.json", { eager: true, import: "default" }) };
const examples = new Map<string, unknown>();
for (const [path, value] of Object.entries(modules)) examples.set(path.replace(/^.*\//, "").replace(/\.json$/, ""), value);
for (const [path, value] of Object.entries(import.meta.glob("../test/fixtures/sequence/*.json", { eager: true, import: "default" }))) examples.set(`stress-sequence-${path.replace(/^.*\//, "").replace(/\.json$/, "")}`, value);

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const stage = $<HTMLDivElement>("stage");
const select = $<HTMLSelectElement>("example");
const scrub = $<HTMLInputElement>("scrub");
const clock = $<HTMLSpanElement>("clock");
const play = $<HTMLButtonElement>("play");
const stepsList = $<HTMLOListElement>("steps");
const actionsBody = $<HTMLTableSectionElement>("actions");

let viz: Viz | null = null;
let theme: "light" | "dark" = "light";
let motion: "full" | "reduced" = "full";
let scrubbing = false;
let shownStep = -2;

for (const name of [...examples.keys()].sort()) {
  const option = document.createElement("option");
  option.value = name;
  option.textContent = name;
  select.appendChild(option);
}
const params = new URLSearchParams(location.search);
select.value = params.get("example") ?? (examples.has("flow-order-emails") ? "flow-order-emails" : (select.options[0]?.value ?? ""));

function setPressed(groupId: string, value: string): void {
  for (const button of $<HTMLDivElement>(groupId).querySelectorAll("button")) button.setAttribute("aria-pressed", String(button.dataset["value"] === value));
}

function issues(input: unknown): void {
  const result = validateScene(input);
  const list = $<HTMLUListElement>("issues");
  list.textContent = "";
  const entries = result.ok ? result.warnings : [...result.issues, ...result.warnings];
  $<HTMLDivElement>("issues-card").hidden = entries.length === 0;
  for (const issue of entries) {
    const item = document.createElement("li");
    const code = document.createElement("code");
    code.textContent = issue.path || "(root)";
    item.append(code, ` ${issue.message}${issue.hint ? ` ${issue.hint}` : ""}`);
    list.appendChild(item);
  }
}

function renderSteps(steps: readonly StepInfo[]): void {
  stepsList.textContent = "";
  const start = document.createElement("li");
  const startButton = document.createElement("button");
  startButton.innerHTML = `<span class="n">−1</span>Before`;
  startButton.dataset["step"] = "-1";
  start.appendChild(startButton);
  stepsList.appendChild(start);
  let scene: string | null | undefined;
  for (const step of steps) {
    if (step.sceneId !== scene && steps.some((s) => s.sceneId !== steps[0]?.sceneId)) {
      scene = step.sceneId;
      const label = document.createElement("li");
      label.className = "part";
      label.textContent = step.sceneTitle;
      stepsList.appendChild(label);
    }
    if (step.chapterStart && step.part) {
      const chapter = document.createElement("li");
      chapter.className = "part chapter";
      chapter.textContent = step.part;
      stepsList.appendChild(chapter);
    }
    const item = document.createElement("li");
    const button = document.createElement("button");
    button.dataset["step"] = String(step.index);
    const n = document.createElement("span");
    n.className = "n";
    n.textContent = String(step.index);
    button.append(n, step.title ?? `Step ${String(step.step + 1)}`);
    if (step.say) button.title = step.say;
    item.appendChild(button);
    stepsList.appendChild(item);
  }
}

function describe(): void {
  if (!viz) return;
  const n = viz.step;
  for (const button of stepsList.querySelectorAll("button")) button.setAttribute("aria-current", String(button.dataset["step"] === String(n)));
  const info = n >= 0 ? viz.steps[n] : undefined;
  $<HTMLDivElement>("where").textContent = info ? `${info.sceneTitle} · step ${String(info.step + 1)}${info.part ? ` · ${info.part}` : ""}` : "Before the first step";
  $<HTMLHeadingElement>("step-title").textContent = info?.title ?? info?.part ?? (info ? `Step ${String(info.step + 1)}` : "Step −1");
  $<HTMLParagraphElement>("say").textContent = info?.say ?? "—";
  $<HTMLSpanElement>("minms").textContent = info ? `run ${String(info.minMs)} ms` : "";
  actionsBody.textContent = "";
  for (const action of info?.actions ?? []) {
    const row = document.createElement("tr");
    row.dataset["start"] = String(action.start);
    row.dataset["end"] = String(action.start + action.duration);
    for (const [text, cls] of [
      [action.id, ""],
      [action.targets.join(", ") || "—", ""],
      [String(action.start), "num"],
      [String(action.duration), "num"],
    ] as const) {
      const cell = document.createElement("td");
      cell.textContent = text;
      if (cls) cell.className = cls;
      row.appendChild(cell);
    }
    actionsBody.appendChild(row);
  }
  const max = info ? info.minMs + 4000 : 1000;
  scrub.max = String(max);
}

function load(name: string): void {
  viz?.destroy();
  const input = examples.get(name);
  issues(input);
  const url = new URL(location.href);
  url.searchParams.set("example", name);
  history.replaceState(null, "", url);
  try {
    listSteps(input);
  } catch {
    viz = null;
    stage.textContent = "This example does not validate. See the issues on the right.";
    return;
  }
  stage.textContent = "";
  viz = createViz(stage, input, { theme, motion, step: -1 });
  viz.on("step", () => describe());
  viz.on("error", (error) => console.error(error));
  viz.on("select", (payload) => {
    $<HTMLPreElement>("selection").textContent = payload?.text ?? "Nothing selected.";
  });
  viz.on("interact", (event) => {
    $<HTMLSpanElement>("interact").textContent = `interact: ${event.kind}`;
  });
  renderSteps(viz.steps);
  shownStep = -2;
  describe();
}

stepsList.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest("button");
  if (!button || !viz) return;
  const n = Number(button.dataset["step"]);
  const animate = n === viz.step + 1;
  void viz.setStep(n, { animate });
  updatePlay();
});
$<HTMLButtonElement>("next").addEventListener("click", () => {
  void viz?.next();
  updatePlay();
});
$<HTMLButtonElement>("prev").addEventListener("click", () => {
  void viz?.prev();
  updatePlay();
});
play.addEventListener("click", () => {
  if (!viz) return;
  if (viz.paused) viz.resume();
  else viz.pause();
  updatePlay();
});
function scrubTo(): void {
  if (!viz || viz.step < 0) return;
  estimate = Number(scrub.value);
  viz.seek(viz.step, estimate);
  updatePlay();
}
scrub.addEventListener("input", () => {
  scrubbing = true;
  scrubTo();
});
scrub.addEventListener("change", () => {
  scrubTo();
  scrubbing = false;
});
$<HTMLSelectElement>("rate").addEventListener("change", (event) => viz?.setRate(Number((event.target as HTMLSelectElement).value)));
select.addEventListener("change", () => load(select.value));
for (const id of ["theme", "motion"]) {
  $<HTMLDivElement>(id).addEventListener("click", (event) => {
    const value = (event.target as HTMLElement).closest("button")?.dataset["value"];
    if (!value || !viz) return;
    if (id === "theme") {
      theme = value as "light" | "dark";
      viz.setTheme(theme);
    } else {
      motion = value as "full" | "reduced";
      viz.setMotion(motion);
    }
    setPressed(id, value);
  });
}

function updatePlay(): void {
  play.textContent = viz?.paused ? "Play" : "Pause";
}

let estimate = 0;
function loop(): void {
  if (viz) {
    if (viz.step !== shownStep) shownStep = viz.step;
    estimate = viz.step < 0 ? 0 : clockOf(viz);
    if (scrubbing) estimate = Number(scrub.value);
    if (!scrubbing) scrub.value = String(Math.min(Number(scrub.max), estimate));
    clock.textContent = `${String(Math.round(estimate))} ms`;
    for (const row of actionsBody.querySelectorAll("tr")) {
      const start = Number((row as HTMLElement).dataset["start"]);
      const end = Number((row as HTMLElement).dataset["end"]);
      row.classList.toggle("running", estimate >= start && estimate < end);
    }
  }
  requestAnimationFrame(loop);
}

setPressed("theme", theme);
setPressed("motion", motion);
load(select.value);
updatePlay();
requestAnimationFrame(loop);
