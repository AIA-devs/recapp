import { describe, expect, it } from "vitest";
import { validateScene } from "../src/core/validate.js";
import { listSteps } from "../src/core/program.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { flowEngine, seededRandom } from "./flow-fixtures.js";
import { clone, type Json } from "./helpers.js";
import { FakeHost, picture } from "./host.js";

type Kind = "node" | "edge" | "group";

interface RefObject {
  id: string;
  type: Kind;
  level: string | null;
  group: string | null;
  ends: [string, string] | null;
  inside: boolean;
  label: string | null;
  sublabel: string | null;
  hidden: boolean;
  change: string | null;
  edgeIndex: number;
}

interface RefLevel {
  owner: string | null;
  edges: string[];
}

interface RefModel {
  objects: Map<string, RefObject>;
  levels: Map<string, RefLevel>;
}

function modelOf(scene: Json): RefModel {
  const objects = new Map<string, RefObject>();
  const levels = new Map<string, RefLevel>();
  const walk = (level: Json, owner: string | null) => {
    const info: RefLevel = { owner, edges: [] };
    levels.set(owner ?? "", info);
    for (const node of (level["nodes"] as Json[]) ?? []) {
      const id = node["id"] as string;
      objects.set(id, {
        id,
        type: "node",
        level: owner,
        group: (node["group"] as string | undefined) ?? null,
        ends: null,
        inside: node["inside"] !== undefined,
        label: node["label"] as string,
        sublabel: (node["sublabel"] as string | undefined) ?? null,
        hidden: node["hidden"] === true,
        change: (node["change"] as string | undefined) ?? null,
        edgeIndex: -1,
      });
      if (node["inside"]) walk(node["inside"] as Json, id);
    }
    ((level["edges"] as Json[] | undefined) ?? []).forEach((edge, index) => {
      const from = edge["from"] as string;
      const to = edge["to"] as string;
      const id = (edge["id"] as string | undefined) ?? `${from}->${to}`;
      info.edges.push(id);
      objects.set(id, {
        id,
        type: "edge",
        level: owner,
        group: null,
        ends: [from, to],
        inside: false,
        label: (edge["label"] as string | undefined) ?? null,
        sublabel: null,
        hidden: edge["hidden"] === true,
        change: (edge["change"] as string | undefined) ?? null,
        edgeIndex: index,
      });
    });
    for (const group of (level["groups"] as Json[] | undefined) ?? []) {
      const id = group["id"] as string;
      objects.set(id, { id, type: "group", level: owner, group: null, ends: null, inside: false, label: group["label"] as string, sublabel: null, hidden: group["hidden"] === true, change: (group["change"] as string | undefined) ?? null, edgeIndex: -1 });
    }
  };
  walk(scene, null);
  return { objects, levels };
}

interface RefObjectState {
  hidden: boolean;
  status: string;
  badge: string | null;
  label: string | null;
  sublabel: string | null;
  mark: string | null;
}

interface RefState {
  objects: Map<string, RefObjectState>;
  open: string | null;
  openNodes: Set<string>;
  camera: "all" | string[];
  region: unknown;
  visible: Set<string>;
  drawn: Set<string>;
  focus: string[] | null;
  emphasis: Map<string, string>;
  title: string | null;
  pulse: string[];
  callouts: { at: string; text: string }[];
  hops: { edge: string | null; forward: boolean }[][];
}

function containersOf(model: RefModel, id: string): string[] {
  const object = model.objects.get(id);
  if (!object) return [];
  const out: string[] = [];
  if (object.type === "node" && object.group !== null) out.push(object.group);
  if (object.level !== null) out.push(object.level);
  return out;
}

function ancestors(model: RefModel, id: string): string[] {
  const out: string[] = [];
  const queue = containersOf(model, id);
  while (queue.length > 0) {
    const next = queue.shift() as string;
    if (out.includes(next)) continue;
    out.push(next);
    queue.push(...containersOf(model, next));
  }
  return out;
}

function chain(model: RefModel, open: string | null): string[] {
  const out: string[] = [];
  let current = open;
  while (current !== null) {
    out.unshift(current);
    current = model.objects.get(current)?.level ?? null;
  }
  return out;
}

function referenceState(scene: Json, n: number): RefState {
  const model = modelOf(scene);
  const steps = scene["steps"] as Json[];
  const objects = new Map<string, RefObjectState>();
  for (const object of model.objects.values()) objects.set(object.id, { hidden: object.hidden, status: "idle", badge: null, label: object.label, sublabel: object.sublabel, mark: object.change });
  let open: string | null = null;
  let camera: "all" | string[] = "all";
  for (let i = 0; i <= n; i++) {
    const step = steps[i] as Json;
    const before: string | null = open;
    if (step["open"] !== undefined) open = step["open"] as string | null;
    for (const id of (step["show"] as string[] | undefined) ?? []) objects.get(id)!.hidden = false;
    for (const id of (step["hide"] as string[] | undefined) ?? []) objects.get(id)!.hidden = true;
    for (const [id, patch] of Object.entries((step["set"] as Record<string, Json> | undefined) ?? {})) {
      const state = objects.get(id)!;
      const definition = model.objects.get(id)!;
      if ("status" in patch) state.status = (patch["status"] as string | null) ?? "idle";
      if ("badge" in patch) state.badge = patch["badge"] as string | null;
      if ("label" in patch) state.label = (patch["label"] as string | null) ?? definition.label;
      if ("sublabel" in patch) state.sublabel = (patch["sublabel"] as string | null) ?? definition.sublabel;
    }
    for (const [id, value] of Object.entries((step["mark"] as Record<string, string> | undefined) ?? {})) objects.get(id)!.mark = value === "none" ? null : value;
    if (step["camera"] !== undefined) camera = step["camera"] as "all" | string[];
    else if (open !== before) camera = "all";
  }
  const openPath = chain(model, open);
  const openNodes = new Set(openPath);
  const memo = new Map<string, boolean>();
  const isVisible = (id: string): boolean => {
    const known = memo.get(id);
    if (known !== undefined) return known;
    const object = model.objects.get(id)!;
    let result = !objects.get(id)!.hidden;
    if (result && object.level !== null) result = isVisible(object.level) && openNodes.has(object.level);
    if (result && object.type === "node" && object.group !== null) result = isVisible(object.group);
    if (result && object.ends) result = isVisible(object.ends[0]) && isVisible(object.ends[1]);
    memo.set(id, result);
    return result;
  };
  const visible = new Set([...model.objects.keys()].filter(isVisible));
  const innermost = openPath[openPath.length - 1];
  const drawn = new Set(
    [...visible].filter((id) => {
      if (innermost === undefined || id === innermost) return true;
      const object = model.objects.get(id)!;
      if (object.level === innermost) return true;
      return object.type === "edge" && object.level === model.objects.get(innermost)!.level && object.ends !== null && object.ends.includes(innermost);
    }),
  );
  const region = camera === "all" ? (innermost !== undefined ? { kind: "open", id: innermost } : { kind: "all" }) : { kind: "ids", ids: camera };
  const own = n >= 0 ? (steps[n] as Json) : {};
  const focus = (own["focus"] as string[] | undefined) ?? null;
  const emphasis = new Map<string, string>();
  if (focus === null) {
    for (const id of model.objects.keys()) emphasis.set(id, "normal");
  } else {
    const listed = new Set(focus);
    const strong = new Set([...model.objects.keys()].filter((id) => listed.has(id) || ancestors(model, id).some((a) => listed.has(a))));
    const bright = new Set(strong);
    for (const id of listed) {
      const ends = model.objects.get(id)?.ends;
      if (ends) ends.forEach((end) => bright.add(end));
    }
    for (const object of model.objects.values()) if (object.ends && strong.has(object.ends[0]) && strong.has(object.ends[1])) bright.add(object.id);
    const lit = new Set<string>();
    for (const id of bright) for (const a of ancestors(model, id)) lit.add(a);
    for (const id of model.objects.keys()) emphasis.set(id, bright.has(id) || lit.has(id) ? "focused" : "dimmed");
  }
  const hops = ((own["send"] as Json[] | undefined) ?? []).map((packet) => {
    const path = packet["path"] as string[];
    const out: { edge: string | null; forward: boolean }[] = [];
    for (let i = 0; i + 1 < path.length; i++) {
      const a = path[i] as string;
      const b = path[i + 1] as string;
      const level = model.levels.get(model.objects.get(a)?.level ?? "");
      const candidates = (level?.edges ?? []).filter((id) => {
        const ends = model.objects.get(id)?.ends;
        return visible.has(id) && ends !== null && ends !== undefined && ((ends[0] === a && ends[1] === b) || (ends[0] === b && ends[1] === a));
      });
      const forward = candidates.find((id) => model.objects.get(id)?.ends?.[0] === a);
      const chosen = forward ?? candidates[0] ?? null;
      out.push({ edge: chosen, forward: chosen === null ? true : model.objects.get(chosen)?.ends?.[0] === a });
    }
    return out;
  });
  return {
    objects,
    open,
    openNodes,
    camera,
    region,
    visible,
    drawn,
    focus,
    emphasis,
    title: (own["title"] as string | undefined) ?? null,
    pulse: [...new Set((own["pulse"] as string[] | undefined) ?? [])],
    callouts: ((own["callout"] as { at: string; text: string }[] | undefined) ?? []).map((c) => ({ at: c.at, text: c.text })),
    hops,
  };
}

const STATUSES = ["idle", "active", "busy", "ok", "error", "off"];
const LINE = ["idle", "active", "error", "off"];
const MARKS = ["added", "changed", "removed", "none"];

function pick<T>(random: () => number, list: readonly T[]): T {
  return list[Math.floor(random() * list.length)] as T;
}

function some<T>(random: () => number, list: readonly T[], p: number): T[] {
  return list.filter(() => random() < p);
}

function randomLevel(random: () => number, prefix: string, depth: number, counter: { n: number }): Json {
  const count = 2 + Math.floor(random() * 3);
  const groups = depth === 0 ? Math.floor(random() * 3) : Math.floor(random() * 2);
  const groupIds = Array.from({ length: groups }, (_, i) => `${prefix}g${String(i)}`);
  const nodes: Json[] = [];
  for (let i = 0; i < count; i++) {
    const id = `${prefix}n${String(counter.n++)}`;
    const node: Json = { id, kind: pick(random, ["service", "database", "queue", "user", "cache"]), label: `L ${id}` };
    if (random() < 0.3) node["sublabel"] = `sub ${id}`;
    if (groupIds.length > 0 && random() < 0.5) node["group"] = pick(random, groupIds);
    if (random() < 0.2) node["hidden"] = true;
    if (random() < 0.2) node["change"] = pick(random, ["added", "changed", "removed"]);
    if (depth < 2 && random() < (depth === 0 ? 0.5 : 0.35)) node["inside"] = randomLevel(random, `${id}-`, depth + 1, counter);
    nodes.push(node);
  }
  const edges: Json[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < count + 1; i++) {
    const a = pick(random, nodes)["id"] as string;
    const b = pick(random, nodes)["id"] as string;
    if (a === b || seen.has(`${a}|${b}`)) continue;
    seen.add(`${a}|${b}`);
    const edge: Json = { from: a, to: b };
    if (random() < 0.25) edge["hidden"] = true;
    if (random() < 0.3) edge["label"] = "e";
    edges.push(edge);
  }
  if (edges.length > 0 && random() < 0.3) {
    const first = edges[0] as Json;
    first["id"] = `${prefix}p1`;
    edges.push({ id: `${prefix}p2`, from: first["from"], to: first["to"] });
  }
  return { nodes, edges, groups: groupIds.map((id) => ({ id, label: `G ${id}`, ...(random() < 0.25 ? { hidden: true } : {}) })) };
}

function randomScene(seed: number): Json | null {
  const random = seededRandom(seed);
  const level = randomLevel(random, "", 0, { n: 0 });
  const scene: Json = { version: 1, template: "flow", title: `Random ${String(seed)}`, ...level, steps: [] };
  const model = modelOf(scene);
  const all = [...model.objects.values()];
  const openable = all.filter((o) => o.inside).map((o) => o.id);
  const stepCount = 4 + Math.floor(random() * 5);
  const steps: Json[] = [];
  scene["steps"] = steps;
  for (let i = 0; i < stepCount; i++) {
    const step: Json = {};
    steps.push(step);
    const before = referenceState(scene, i - 1);
    if (openable.length > 0 && random() < 0.35) step["open"] = random() < 0.25 ? null : pick(random, openable);
    const hiddenNow = all.filter((o) => before.objects.get(o.id)?.hidden);
    const shown = some(random, hiddenNow, 0.4).map((o) => o.id);
    const hidden = some(random, all.filter((o) => !shown.includes(o.id)), 0.08).map((o) => o.id);
    if (shown.length > 0) step["show"] = shown;
    if (hidden.length > 0) step["hide"] = hidden;
    const set: Record<string, Json> = {};
    for (const object of some(random, all, 0.15)) {
      const patch: Json = {};
      if (object.type === "node") {
        if (random() < 0.6) patch["status"] = random() < 0.15 ? null : pick(random, STATUSES);
        if (random() < 0.4) patch["badge"] = random() < 0.3 ? null : `b${String(i)}`;
        if (random() < 0.3) patch["label"] = random() < 0.3 ? null : `New ${object.id}`;
        if (random() < 0.3) patch["sublabel"] = random() < 0.3 ? null : `s${String(i)}`;
      } else if (object.type === "edge") {
        if (random() < 0.6) patch["status"] = pick(random, LINE);
        if (random() < 0.3) patch["label"] = random() < 0.3 ? null : `l${String(i)}`;
      } else {
        if (random() < 0.5) patch["badge"] = random() < 0.3 ? null : `gb${String(i)}`;
        if (random() < 0.5) patch["label"] = random() < 0.3 ? null : `G${String(i)}`;
      }
      set[object.id] = patch;
    }
    if (Object.keys(set).length > 0) step["set"] = set;
    const marks = some(random, all, 0.1);
    if (marks.length > 0) step["mark"] = Object.fromEntries(marks.map((o) => [o.id, pick(random, MARKS)]));
    let state = referenceState(scene, i);
    if (step["open"] !== undefined && step["open"] !== null && !state.visible.has(step["open"] as string)) {
      delete step["open"];
      state = referenceState(scene, i);
    }
    const shownOk = shown.filter((id) => {
      const object = model.objects.get(id)!;
      const placed = (x: string): boolean => !state.objects.get(x)?.hidden && containersOf(model, x).every((c) => placed(c));
      return containersOf(model, id).every((c) => placed(c)) && (object.ends === null || object.ends.every((e) => placed(e)));
    });
    if (shownOk.length > 0) step["show"] = shownOk;
    else delete step["show"];
    state = referenceState(scene, i);
    const visible = [...state.drawn];
    if (visible.length > 0) {
      if (random() < 0.4) step["focus"] = some(random, visible, 0.3).slice(0, 4);
      if ((step["focus"] as string[] | undefined)?.length === 0) delete step["focus"];
      if (random() < 0.3) step["pulse"] = some(random, visible, 0.2).slice(0, 3);
      if ((step["pulse"] as string[] | undefined)?.length === 0) delete step["pulse"];
      if (random() < 0.25) step["callout"] = [{ at: pick(random, visible), text: "Note" }];
      if (random() < 0.2) step["camera"] = random() < 0.4 ? "all" : some(random, visible, 0.3).slice(0, 3);
      if (Array.isArray(step["camera"]) && (step["camera"] as string[]).length === 0) delete step["camera"];
    }
    if (random() < 0.3) step["title"] = `Title ${String(i)}`;
    const edges = visible.filter((id) => model.objects.get(id)?.type === "edge" && (model.objects.get(id)?.ends ?? []).every((end) => state.drawn.has(end)));
    const packets: Json[] = [];
    for (let p = 0; p < 3 && edges.length > 0; p++) {
      if (random() < 0.5) continue;
      const edge = model.objects.get(pick(random, edges))!;
      const ends = edge.ends!;
      const path = random() < 0.5 ? [ends[0], ends[1]] : [ends[1], ends[0]];
      if (random() < 0.3) path.push(path[0] as string);
      const packet: Json = { path };
      if (packets.length > 0 && random() < 0.4) packet["with"] = "previous";
      packets.push(packet);
    }
    if (packets.length > 0) step["send"] = packets;
    state = referenceState(scene, i);
  }
  const result = validateScene(scene);
  if (!result.ok) {
    rejected.push(`${scene["title"] as string}: ${result.issues.map((issue) => `${issue.path} ${issue.message}`).join("; ")}`);
    return null;
  }
  return scene;
}

const rejected: string[] = [];

function scenes(count: number): Json[] {
  const out: Json[] = [];
  for (let seed = 1; out.length < count && seed < count * 20; seed++) {
    const scene = randomScene(seed);
    if (scene) out.push(scene);
  }
  return out;
}

const RANDOM = scenes(60);

function engineView(scene: Json, n: number): unknown {
  const state = flowEngine(scene).state(n);
  return {
    objects: Object.fromEntries([...state.objects.entries()].map(([id, s]) => [id, { ...s }]).sort()),
    open: state.lasting.open,
    camera: state.camera,
    region: state.region,
    visible: [...state.visible].sort(),
    drawn: [...state.drawn].sort(),
    focus: state.focus,
    emphasis: Object.fromEntries([...state.emphasis.entries()].sort()),
    title: state.title,
    pulse: state.pulse,
    callouts: state.callouts,
    hops: state.moment.packets.map((p) => p.hops.map((h) => ({ edge: h.edge, forward: h.forward }))),
  };
}

function referenceView(scene: Json, n: number): unknown {
  const state = referenceState(scene, n);
  return {
    objects: Object.fromEntries([...state.objects.entries()].map(([id, s]) => [id, { ...s }]).sort()),
    open: state.open,
    camera: state.camera,
    region: state.region,
    visible: [...state.visible].sort(),
    drawn: [...state.drawn].sort(),
    focus: state.focus,
    emphasis: Object.fromEntries([...state.emphasis.entries()].sort()),
    title: state.title,
    pulse: state.pulse,
    callouts: state.callouts,
    hops: state.hops,
  };
}

describe("review: state of random scenes against a fold by the letter of 3.3 to 3.5", () => {
  it("generates enough valid random scenes, and validateScene rejects none of the generated ones", () => {
    expect(RANDOM.length).toBeGreaterThanOrEqual(40);
    expect(rejected).toEqual([]);
  });

  it("every step, -1 included, equals the reference fold", { timeout: 60000 }, () => {
    for (const scene of RANDOM) {
      const count = (scene["steps"] as Json[]).length;
      for (let n = -1; n < count; n++) expect({ title: scene["title"], n, ...(engineView(scene, n) as object) }).toEqual({ title: scene["title"], n, ...(referenceView(scene, n) as object) });
    }
  });

  it("the state of step N does not change when later steps are cut off", { timeout: 60000 }, () => {
    for (const scene of RANDOM.slice(0, 20)) {
      const steps = scene["steps"] as Json[];
      for (let n = 0; n < steps.length; n++) {
        const cut = clone(scene);
        cut["steps"] = steps.slice(0, n + 1);
        expect(engineView(cut, n)).toEqual(engineView(scene, n));
      }
    }
  });

  it("a step that writes null for every patch key returns the object to its definition", () => {
    const scene = clone(RANDOM[0] as Json);
    const model = modelOf(scene);
    const node = [...model.objects.values()].find((o) => o.type === "node")!;
    const steps = scene["steps"] as Json[];
    steps.push({ set: { [node.id]: { status: "busy", badge: "x", label: "Other", sublabel: "other" } } });
    steps.push({ set: { [node.id]: { status: null, badge: null, label: null, sublabel: null } } });
    const state = flowEngine(scene).state(steps.length - 1).objects.get(node.id);
    expect(state).toMatchObject({ status: "idle", badge: null, label: node.label, sublabel: node.sublabel });
  });
});

function canonical(el: Element): string {
  if (el.getAttribute("visibility") === "hidden" || el.getAttribute("opacity") === "0") return "";
  const tag = el.tagName.toLowerCase();
  if (tag === "style" || tag === "defs") return "";
  const attrs = [...el.attributes].map((a) => `${a.name}=${a.value.replace(/\brv\d+s(?=\d)/g, "rv#s")}`).sort().join(" ");
  const text = el.children.length === 0 ? (el.textContent ?? "") : "";
  const kids = [...el.children].map(canonical).filter((s) => s !== "").sort();
  return `${tag}[${attrs}]${text}{${kids.join(",")}}`;
}

function firstDifference(a: string, b: string): string {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return `fresh: ${a.slice(Math.max(0, i - 160), i + 200)}\nroute: ${b.slice(Math.max(0, i - 160), i + 200)}`;
}

interface Measured {
  scene: string;
  target: number;
  ms: number;
  ordered: boolean;
  content: boolean;
  difference: string;
}

function measureRoutes(count: number): Measured[] {
  const out: Measured[] = [];
  for (const [k, scene] of RANDOM.slice(0, count).entries()) {
    const steps = listSteps(scene);
    const random = seededRandom(100 + k);
    const freshHost = new FakeHost(1000, 640);
    const routedHost = new FakeHost(1000, 640);
    for (let target = 0; target < steps.length; target++) {
      const moments = [steps[target]!.minMs, Math.floor(random() * (steps[target]!.minMs + 3000))];
      for (const ms of moments) {
        const freshContainer = freshHost.container();
        const fresh = createVizWithHost(freshHost, freshContainer, scene, { step: -1 });
        fresh.seek(target, ms);
        const routedContainer = routedHost.container();
        const routed = createVizWithHost(routedHost, routedContainer, scene, { step: -1 });
        routedHost.frame();
        for (let j = 0; j < 4; j++) {
          void routed.setStep(Math.floor(random() * steps.length));
          routedHost.run(Math.floor(random() * 1500));
          routed.seek(target, Math.floor(random() * (steps[target]!.minMs + 1)));
        }
        routed.seek(target, ms);
        const a = picture(freshContainer.querySelector("svg")!);
        const b = picture(routedContainer.querySelector("svg")!);
        const ca = canonical(freshContainer.querySelector("svg")!);
        const cb = canonical(routedContainer.querySelector("svg")!);
        out.push({ scene: scene["title"] as string, target, ms, ordered: a === b, content: ca === cb, difference: ca === cb ? (a === b ? "" : firstDifference(a, b)) : firstDifference(ca, cb) });
        fresh.destroy();
        routed.destroy();
        freshContainer.remove();
        routedContainer.remove();
      }
    }
    freshHost.window.close();
    routedHost.window.close();
  }
  return out;
}

describe("review: the picture of random scenes does not depend on the route", () => {
  const results = measureRoutes(6);

  it("what is drawn at (N, t) is the same after any route as on a fresh instance", () => {
    expect(results.filter((r) => !r.content).map((r) => `${r.scene} step ${String(r.target)} at ${String(r.ms)}\n${r.difference}`)).toEqual([]);
  });

  it("the stacking order of what is drawn at (N, t) is the same too", () => {
    expect(results.filter((r) => r.content && !r.ordered).map((r) => `${r.scene} step ${String(r.target)} at ${String(r.ms)}\n${r.difference}`)).toEqual([]);
  });
});

describe("review: the stacking order of a cross-fade does not depend on the route", () => {
  it("a status that changes from error to off is drawn the same way after any route", () => {
    const scene: Json = {
      version: 1,
      template: "flow",
      title: "Status",
      nodes: [
        { id: "a", kind: "service", label: "A" },
        { id: "b", kind: "service", label: "B" },
      ],
      edges: [{ from: "a", to: "b" }],
      steps: [{}, { set: { a: { status: "error" } } }, { set: { a: { status: "off" } } }, {}],
    };
    const draw = (route: number[][]) => {
      const host = new FakeHost(1000, 640);
      const container = host.container();
      const viz = createVizWithHost(host, container, scene, { step: -1 });
      for (const [step, ms] of route) viz.seek(step as number, ms as number);
      const out = picture(container.querySelector("svg")!);
      viz.destroy();
      host.window.close();
      return out;
    };
    expect(draw([[3, 0], [2, 400]])).toBe(draw([[2, 400]]));
  });
});
