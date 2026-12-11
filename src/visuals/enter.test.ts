import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { test } from "node:test";
import type { SceneVisual } from "../presentation.js";
import { expandEnter, hasEnter, revealedVisual, startsEmpty } from "./enter.js";
import { bundlePath, openLibrary, sceneOf, type Library } from "./library.js";

interface Described {
  payload: { items: { state: { emphasis: string } }[] };
}

interface Action {
  id: string;
  start: number;
}

interface Bundle {
  describeElement(visual: SceneVisual, id: string, step: number): Described | null;
  listSteps(scene: unknown): { actions: Action[] }[];
}

async function library(): Promise<Library> {
  const opened = await openLibrary();
  assert.ok(opened, "The visuals library is missing");
  return opened;
}

async function bundle(): Promise<Bundle> {
  return (await import(pathToFileURL(bundlePath()).href)) as Bundle;
}

const node = (id: string, kind: string, label: string, extra: Record<string, unknown> = {}) => ({ id, kind, label, ...extra });

const scheme: SceneVisual = {
  template: "flow",
  data: {
    title: "Jobs go through a queue",
    nodes: [node("web", "client", "Web"), node("api", "service", "Orders API"), node("queue", "queue", "Jobs"), node("worker", "worker", "Mailer"), node("db", "database", "orders")],
    edges: [
      { from: "web", to: "api" },
      { from: "api", to: "queue" },
      { from: "queue", to: "worker" },
      { from: "worker", to: "db" },
    ],
  },
  steps: [
    { enter: ["web", "api"], send: [{ path: ["web", "api"], label: "order" }] },
    { enter: ["queue"], send: [{ path: ["api", "queue"], label: "job" }] },
    { enter: ["worker", "db"] },
    { focus: ["api"], set: { api: { badge: "202" } } },
  ],
};

function emphasis(described: Described | null): string | null {
  return described?.payload.items[0]?.state.emphasis ?? null;
}

test("a part that enters is off the picture until its step, comes in there lit with its lines to what is drawn, and stays", async () => {
  const revealed = revealedVisual(scheme, await library());
  assert.deepEqual(revealed.issues, []);
  assert.equal(revealed.ok, true);
  assert.ok(!hasEnter(revealed.visual), "the stored visual uses only the library's own fields");
  assert.deepEqual(
    revealed.visual.steps.map((step) => [step.show, step.focus]),
    [
      [["web", "api"], ["web", "api", "web->api"]],
      [["queue"], ["queue", "api->queue"]],
      [["worker", "db"], ["worker", "db", "queue->worker", "worker->db"]],
      [undefined, ["api"]],
    ],
  );
  assert.ok((revealed.visual.data.nodes as { hidden?: boolean }[]).every((entry) => entry.hidden === true));
  assert.equal("hidden" in (scheme.data.nodes as object[])[0]!, false, "the written visual is not changed");
  const library_ = await bundle();
  const at = (id: string, step: number) => emphasis(library_.describeElement(revealed.visual, id, step));
  assert.equal(at("queue", -1), null);
  assert.equal(at("queue", 0), null, "the queue is not drawn before the narration gets to it");
  assert.equal(at("queue", 1), "focused", "the queue is lit while its step is said");
  assert.equal(at("api", 1), "focused", "the part it connects to is lit with it");
  assert.equal(at("web", 1), "dimmed", "the parts told before stay, dimmed");
  assert.equal(at("queue", 2), "focused");
  assert.equal(at("web", 2), "dimmed");
  assert.equal(at("worker", 1), null);
  assert.equal(at("queue", 3), "dimmed", "a part that came in stays on the picture");
  const steps = library_.listSteps(sceneOf(revealed.visual));
  const actions = steps[1]?.actions ?? [];
  assert.deepEqual(
    actions.filter((action) => action.id.startsWith("appear:")).map((action) => action.id),
    ["appear:queue", "appear:api->queue"],
  );
  const packet = actions.find((action) => action.id === "packet:0");
  assert.ok(packet && packet.start >= 800, "the job flies only once the queue has appeared");
});

test("a step that enters parts and has its own focus keeps that focus", async () => {
  const revealed = revealedVisual({ ...scheme, steps: [{ enter: ["web", "api"], focus: ["web"] }, ...scheme.steps.slice(1)] }, await library());
  assert.deepEqual(revealed.issues, []);
  assert.deepEqual(revealed.visual.steps[0]?.focus, ["web"]);
  assert.deepEqual(revealed.visual.steps[0]?.show, ["web", "api"]);
});

test("a visual without enter goes to the library as it is", async () => {
  const plain: SceneVisual = { template: "flow", data: scheme.data, steps: [{ focus: ["api"] }] };
  const revealed = revealedVisual(plain, await library());
  assert.equal(revealed.visual, plain);
  assert.equal(revealed.ok, true);
  assert.equal(expandEnter(plain).visual, plain);
});

test("an enter that names nothing, names a part twice or fights with show goes back with a hint", async () => {
  const revealed = revealedVisual(
    {
      ...scheme,
      steps: [{ enter: ["web", "api", "qeue"] }, { enter: ["api"], show: [] }, { enter: "worker" }, { enter: ["db"] }, { show: ["queue"] }, { enter: ["queue"] }],
    },
    await library(),
  );
  assert.equal(revealed.ok, false);
  const lines = revealed.issues.map((issue) => `${issue.path}: ${issue.message} ${issue.hint ?? ""}`);
  assert.match(lines[0] ?? "", /^steps\[0\]\.enter\[2\]: There is no object with id "qeue" in "data"\. Enter only ids that "data" defines: "web", "api", "queue"/);
  assert.match(lines[1] ?? "", /^steps\[1\]\.enter\[0\]: "api" already enters at steps\[0\]\. A part enters once/);
  assert.match(lines[2] ?? "", /^steps\[2\]\.enter: "enter" must be a list of ids\./);
  assert.match(lines[3] ?? "", /^steps\[5\]\.enter\[0\]: "queue" enters here and is also named in "show" at steps\[4\]\./);
});

test("what the library refuses about a part that enters is told about the enter the copy wrote", async () => {
  const lib = await library();
  const grouped = revealedVisual(
    {
      template: "flow",
      data: {
        title: "Backend",
        nodes: [node("web", "client", "Web"), node("api", "service", "API", { group: "back" })],
        edges: [{ from: "web", to: "api" }],
        groups: [{ id: "back", label: "Backend", hidden: true }],
      },
      steps: [{ show: [], enter: ["api"] }, { show: ["back"] }],
    },
    lib,
  );
  assert.equal(grouped.issues[0]?.path, "steps[0].enter[0]");
  assert.match(grouped.issues[0]?.message ?? "", /"api" cannot enter here: its group "back" is hidden at this step\./);
  const staged = revealedVisual(
    {
      template: "pipeline",
      data: { title: "Deploy", stages: [{ id: "build", label: "Build" }, { id: "ship", label: "Ship" }] },
      steps: [{ at: "build" }, { at: "ship", enter: ["ship"] }],
    },
    lib,
  );
  assert.deepEqual(
    staged.issues.map((issue) => [issue.path, issue.message]),
    [["steps[1].enter[0]", '"ship" cannot enter on its own: this kind of object is always drawn while what holds it is.']],
  );
});

test("when the lines RECAPP would light are not on the picture yet, it lights only the parts that enter", async () => {
  const revealed = revealedVisual(
    {
      template: "flow",
      data: {
        title: "Backend",
        nodes: [node("web", "client", "Web"), node("api", "service", "API"), node("db", "database", "orders", { group: "back" })],
        edges: [
          { from: "web", to: "api" },
          { from: "api", to: "db" },
        ],
        groups: [{ id: "back", label: "Storage", hidden: true }],
      },
      steps: [{ enter: ["api"] }, { show: ["back"] }],
    },
    await library(),
  );
  assert.deepEqual(revealed.issues, []);
  assert.deepEqual(revealed.visual.steps[0]?.focus, ["api"]);
});

test("a picture all of whose parts enter starts empty", () => {
  assert.equal(startsEmpty(expandEnter(scheme).visual), true);
  assert.equal(startsEmpty(expandEnter({ ...scheme, steps: [{ enter: ["api"] }] }).visual), false);
  assert.equal(startsEmpty(scheme), false);
});
