import { describe, expect, it } from "vitest";
import type { StepFields } from "../src/core/fold.js";
import { StepMachine, type TemplateHooks } from "../src/core/machine.js";
import { ObjectIndex, type ObjectType, type SceneObject } from "../src/core/objects.js";
import { STATUSES } from "../src/core/schema.js";
import { visibilityCarrier } from "../src/core/seeds.js";
import { schedule, type ActionSeed } from "../src/core/timeline.js";

const BOX: ObjectType = { name: "box", line: false, hideable: true, patch: { status: STATUSES, badge: true, label: true, sublabel: true } };
const PART: ObjectType = { name: "part", line: false, hideable: false, patch: { status: STATUSES, badge: true, label: true, sublabel: false } };

function object(id: string, type: string, order: number, extra: Partial<SceneObject> = {}): SceneObject {
  return { id, type, order, path: [], containers: [], ends: null, label: id, sublabel: null, hidden: false, change: null, ...extra };
}

function rows<L, M>(machine: StepMachine<SceneObject, StepFields, L, M>, step: number): string[] {
  return schedule(machine.seeds(step), { kinds: machine.kinds }).actions.map((a) => `${a.id} ${String(a.start)}+${String(a.duration)}`);
}

interface HoldStep extends StepFields {
  holds?: Record<string, string[]>;
}

type Holds = Record<string, string | null>;

function bucketsMachine(steps: HoldStep[]) {
  const index = new ObjectIndex([BOX, PART]);
  index.add(object("b1", "box", 0));
  index.add(object("b2", "box", 1));
  index.add(object("b3", "box", 2, { hidden: true }));
  index.add(object("m1", "part", 3));
  index.add(object("m2", "part", 4));
  index.seal();
  const hooks: TemplateHooks<HoldStep, Holds, null> = {
    kinds: ["move", "enter", "leave"],
    initial: () => ({ m1: "b1", m2: null }),
    lasting: (previous, step) => {
      const next: Holds = { ...previous };
      for (const [bucket, items] of Object.entries(step.holds ?? {})) {
        for (const [item, at] of Object.entries(next)) if (at === bucket) next[item] = null;
        for (const item of items) next[item] = bucket;
      }
      return next;
    },
    moment: () => null,
    gate: (id, lasting) => !(id in lasting) || lasting[id] !== null,
    containers: (id, lasting) => (id in lasting ? (lasting[id] === null ? [] : [lasting[id] as string]) : undefined),
    seeds: (context): ActionSeed[] => {
      const out: ActionSeed[] = [];
      for (const item of ["m1", "m2"]) {
        const before = context.prev.lasting[item] ?? null;
        const after = context.cur.lasting[item] ?? null;
        if (before !== null && after !== null && before !== after) {
          out.push({ id: `move:${item}`, kind: "move", targets: [item], stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: 800, arrives: ["b2"] }, { duration: 800, arrives: [after] }], self: null } });
        }
      }
      return out;
    },
  };
  return new StepMachine<SceneObject, HoldStep, Holds, null>(index, steps, hooks);
}

describe("review 2: buckets on the shared frame", () => {
  const machine = bucketsMachine([
    { holds: { b2: ["m1"] }, focus: ["b2"] },
    { holds: { b3: ["m1"] }, show: ["b3"], set: { b3: { status: "busy" } } },
    { holds: { b1: ["m2"] }, hide: ["b3"] },
  ]);

  it("visibility and focus follow the bucket of the step, and an item with no bucket is not drawn", () => {
    expect(machine.state(-1).drawn.has("m2")).toBe(false);
    expect(machine.state(0).emphasis.get("m1")).toBe("focused");
    expect(machine.state(0).emphasis.get("b1")).toBe("dimmed");
    expect(machine.state(2).drawn.has("m1")).toBe(false);
    expect(machine.state(2).drawn.has("m2")).toBe(true);
  });

  it("a change of bucket is carried by the template, and an item leaves with its bucket's disappear", () => {
    expect(visibilityCarrier(machine.context(2), "m2")).toEqual({ kind: "template" });
    expect(visibilityCarrier(machine.context(2), "m1")).toEqual({ kind: "own", id: "b3" });
    expect(rows(machine, 2).filter((r) => r.startsWith("appear") || r.startsWith("disappear"))).toEqual(["disappear:b3 0+800"]);
  });

  it("a move of two segments waits for what appears, and a change on the bucket where a segment ends waits for it", () => {
    expect(rows(machine, 1)).toEqual(["appear:b3 0+800", "focus 0+800", "move:m1 800+1600", "set:b3 2400+300"]);
    expect(rows(machine, 0)).toEqual(["focus 0+800", "move:m1 0+1600"]);
  });
});

interface ExpandStep extends StepFields {
  expand?: string[];
  collapse?: string[];
}

describe("review 2: tree on the shared frame", () => {
  const index = new ObjectIndex([BOX]);
  index.add(object("root", "box", 0));
  index.add(object("dir", "box", 1, { containers: ["root"] }));
  index.add(object("file", "box", 2, { containers: ["dir"], hidden: true }));
  index.seal();
  const parent: Record<string, string> = { dir: "root", file: "dir" };
  const machine = new StepMachine<SceneObject, ExpandStep, Set<string>, null>(index, [{ collapse: ["root"] }, { expand: ["root"], show: ["file"] }, { hide: ["root"] }], {
    initial: () => new Set(["root", "dir"]),
    lasting: (previous, step) => {
      const next = new Set(previous);
      for (const id of step.expand ?? []) next.add(id);
      for (const id of step.collapse ?? []) next.delete(id);
      return next;
    },
    moment: () => null,
    gate: (id, lasting) => parent[id] === undefined || lasting.has(parent[id]),
  });

  it("a node is drawn through hidden and its ancestors together", () => {
    expect([...machine.state(0).drawn].sort()).toEqual(["root"]);
    expect([...machine.state(1).drawn].sort()).toEqual(["dir", "file", "root"]);
  });

  it("an expanding ancestor carries a node even when the step shows it, and a hidden root carries its tree", () => {
    expect(visibilityCarrier(machine.context(1), "file")).toEqual({ kind: "template" });
    expect(visibilityCarrier(machine.context(1), "dir")).toEqual({ kind: "template" });
    expect(visibilityCarrier(machine.context(2), "file")).toEqual({ kind: "own", id: "root" });
    expect(rows(machine, 1)).toEqual([]);
  });
});

interface NowStep extends StepFields {
  now?: number;
}

describe("review 2: timeline on the shared frame", () => {
  it("one move of the now line makes changes on several objects wait for it", () => {
    const index = new ObjectIndex([BOX]);
    index.add(object("span", "box", 0));
    index.add(object("event", "box", 1));
    index.add(object("other", "box", 2));
    index.seal();
    const machine = new StepMachine<SceneObject, NowStep, number | null, null>(index, [{ now: 100 }, { now: 300, set: { span: { status: "ok" }, event: { status: "ok" }, other: { status: "ok" } } }], {
      kinds: ["time", "now", "now-off"],
      initial: () => null,
      lasting: (previous, step) => step.now ?? previous,
      moment: () => null,
      seeds: (context): ActionSeed[] =>
        context.prev.lasting !== null && context.cur.lasting !== context.prev.lasting ? [{ id: "now", kind: "now", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: 1200, arrives: ["span", "event"] }], self: null } }] : [],
    });
    expect(rows(machine, 1)).toEqual(["set:other 0+800", "now 0+1200", "set:span 1200+300", "set:event 1200+300"]);
  });
});

describe("review 2: chart on the shared frame", () => {
  interface ValueStep extends StepFields {
    values?: Record<string, number | null>;
  }
  const index = new ObjectIndex([BOX, PART]);
  index.add(object("series", "box", 0, { hidden: true }));
  index.add(object("v1", "part", 1, { containers: ["series"] }));
  index.seal();
  const machine = new StepMachine<SceneObject, ValueStep, Record<string, number | null>, { ghost: number | null }>(index, [{ show: ["series"] }, { values: { v1: 4 } }, { values: { v1: 6 } }, {}], {
    initial: () => ({ v1: 3 }),
    lasting: (previous, step) => ({ ...previous, ...(step.values ?? {}) }),
    moment: (_step, context) => {
      const before = context.previous?.lasting["v1"] ?? null;
      const now = context.lasting["v1"] ?? null;
      return { ghost: context.previous && before !== now && context.previous.drawn.has("v1") && context.drawn.has("v1") ? before : null };
    },
    gate: (id, lasting) => id !== "v1" || typeof lasting["v1"] === "number",
  });

  it("a value comes in with its series' appear, and a ghost lasts one step", () => {
    expect(visibilityCarrier(machine.context(0), "v1")).toEqual({ kind: "own", id: "series" });
    const frames = machine.objectFrames(0, 400, schedule(machine.seeds(0), { kinds: machine.kinds }), "full", () => 0);
    expect(frames.get("v1")).toMatchObject({ visible: 0.5, entering: "appear" });
    expect([machine.state(1).moment.ghost, machine.state(2).moment.ghost, machine.state(3).moment.ghost]).toEqual([3, 4, null]);
  });
});
