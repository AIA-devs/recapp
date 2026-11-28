import { describe, expect, it } from "vitest";
import type { StepFields } from "../src/core/fold.js";
import { StepMachine, type TemplateHooks } from "../src/core/machine.js";
import { ObjectIndex, type ObjectType, type SceneObject } from "../src/core/objects.js";
import { IssueSink } from "../src/core/issues.js";
import { STATUSES } from "../src/core/schema.js";
import { computeEmphasis } from "../src/core/state.js";
import { kindOrder, schedule, TIMING, type ActionSeed } from "../src/core/timeline.js";
import { flowEngine } from "./flow-fixtures.js";

const TYPES: ObjectType[] = [
  { name: "box", line: false, hideable: true, label: "required", patch: { status: STATUSES, badge: true, label: true, sublabel: false } },
  { name: "link", line: true, hideable: true, label: "optional", patch: { status: null, badge: false, label: true, sublabel: false } },
  { name: "marker", line: false, hideable: false, label: "absent", patch: { status: null, badge: false, label: false, sublabel: false } },
];

function object(id: string, type: string, order: number, extra: Partial<SceneObject> = {}): SceneObject {
  return { id, type, order, path: [], containers: [], ends: null, label: id, sublabel: null, hidden: false, change: null, ...extra };
}

interface ToyStep extends StepFields {
  place?: string | null;
  value?: number;
}

interface ToyLasting {
  place: string | null;
  value: number;
}

interface ToyMoment {
  delta: number | null;
}

function toy(steps: ToyStep[]) {
  const index = new ObjectIndex(TYPES);
  index.add(object("frame", "box", 0));
  index.add(object("a", "box", 1, { containers: ["frame"] }));
  index.add(object("inner", "box", 2, { containers: ["a"] }));
  index.add(object("b", "box", 3));
  index.add(object("a-b", "link", 4, { ends: ["a", "b"] }));
  index.add(object("pin", "marker", 5));
  index.seal();
  const hooks: TemplateHooks<ToyStep, ToyLasting, ToyMoment> = {
    kinds: ["place", "value"],
    initial: () => ({ place: null, value: 0 }),
    lasting: (previous, step) => ({ place: step.place === undefined ? previous.place : step.place, value: step.value ?? previous.value }),
    moment: (_step, context) => ({ delta: context.previous ? context.lasting.value - context.previous.lasting.value : null }),
    gate: (id, lasting) => id !== "pin" || lasting.place !== null,
    seeds: (context): ActionSeed[] => {
      const seeds: ActionSeed[] = [];
      const { prev, cur } = context;
      if (prev.lasting.place !== cur.lasting.place) {
        seeds.push({ id: "place", kind: "place", targets: ["pin"], stepOrder: 0, sceneOrder: 0, timing: { at: "mover", segments: [{ duration: 400, arrives: ["a"] }, { duration: 400, arrives: ["b"] }], self: "pin" } });
      }
      if (prev.lasting.value !== cur.lasting.value) seeds.push({ id: "value", kind: "value", targets: ["pin"], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: TIMING.main }, waitFor: "pin" });
      return seeds;
    },
  };
  return new StepMachine(index, steps, hooks);
}

describe("the shared step machine with a template's hooks", () => {
  it("an object made visible by a template field has no appear of its own", () => {
    const machine = toy([{}, { place: "a" }, { place: null }]);
    expect(machine.state(0).visible.has("pin")).toBe(false);
    expect(machine.state(1).visible.has("pin")).toBe(true);
    expect(machine.seeds(1).map((s) => s.id)).toEqual(["place"]);
    expect(machine.seeds(2).map((s) => s.id)).toEqual(["place"]);
  });

  it("the template carries it in and out of the picture, and the frame says which way", () => {
    const machine = toy([{}, { place: "a" }]);
    const timeline = schedule(machine.seeds(1), { kinds: machine.kinds });
    const frames = machine.objectFrames(1, 200, timeline, "full", (_id, appearing) => (appearing ? 0.25 : 0.75));
    expect(frames.get("pin")).toMatchObject({ visible: 0.25, entering: "appear" });
    expect(machine.objectFrames(1, 9000, timeline, "full", () => 1).get("pin")).toMatchObject({ visible: 1, entering: null });
  });

  it("gives the step before to a one-step look", () => {
    const machine = toy([{ value: 2 }, { value: 5 }, {}]);
    expect(machine.state(-1).moment.delta).toBeNull();
    expect(machine.state(0).moment.delta).toBe(2);
    expect(machine.state(1).moment.delta).toBe(3);
    expect(machine.state(2).moment.delta).toBe(0);
  });

  it("a mover starts at T1, and changes wait for the segment that ends at their object or for the move itself", () => {
    const machine = toy([{}, { place: "b", show: [], set: { a: { status: "active" }, b: { badge: "here" } }, pulse: ["frame"], value: 3 }]);
    const timeline = schedule(machine.seeds(1), { kinds: machine.kinds });
    const at = (id: string) => [timeline.byId.get(id)?.start, timeline.byId.get(id)?.duration];
    expect(at("place")).toEqual([0, 800]);
    expect(at("set:a")).toEqual([400, 300]);
    expect(at("set:b")).toEqual([800, 300]);
    expect(at("value")).toEqual([800, 300]);
    expect(at("pulse:frame")).toEqual([0, 300]);
  });

  it("retime moves the waiting changes with the move", () => {
    const machine = toy([{}, { place: "b", set: { b: { badge: "here" } }, value: 3 }]);
    const timeline = schedule(machine.seeds(1), { kinds: machine.kinds, retiming: new Map([["place", 1000]]) });
    expect(timeline.byId.get("set:b")?.start).toBe(1800);
    expect(timeline.byId.get("value")?.start).toBe(1800);
  });

  it("a mover waits for what appears", () => {
    const machine = toy([{ hide: ["b"] }, { place: "a", show: ["b"] }]);
    const timeline = schedule(machine.seeds(1), { kinds: machine.kinds });
    expect(timeline.byId.get("appear:b")?.start).toBe(0);
    expect(timeline.byId.get("appear:a-b")?.start).toBe(0);
    expect(timeline.byId.get("place")?.start).toBe(800);
  });

  it("a template's kinds sit between token and the table kinds, in the order it lists them", () => {
    const order = kindOrder(["place", "value"]);
    const rank = (kind: string) => order.get(kind) ?? -1;
    expect(rank("token")).toBeLessThan(rank("place"));
    expect(rank("place")).toBeLessThan(rank("value"));
    expect(rank("value")).toBeLessThan(rank("insert"));
    expect(rank("insert")).toBe(rank("removeColumn"));
    expect(rank("removeColumn")).toBeLessThan(rank("scene"));
  });

  it("shares the reference checks: types that cannot be hidden, patch keys per type", () => {
    const machine = toy([{ show: ["pin"], set: { "a-b": { status: "active" }, pin: { label: "x" } } }]);
    const sink = new IssueSink();
    machine.refs(sink).checkCommon(0, machine.steps[0] as ToyStep);
    expect(sink.errors.map((e) => `${e.path}: ${e.message}`)).toEqual([
      'steps[0].show[0]: "pin" is a marker, which "show" does not take.',
      'steps[0].set["a-b"].status: A link has no "status" to set.',
      'steps[0].set.pin.label: A marker has no "label" to set.',
    ]);
  });
});

describe("focus through containers at any depth", () => {
  it("brightens everything inside a listed container, however deep", () => {
    const machine = toy([{ focus: ["frame"] }]);
    const emphasis = machine.state(0).emphasis;
    expect(emphasis.get("a")).toBe("focused");
    expect(emphasis.get("inner")).toBe("focused");
    expect(emphasis.get("b")).toBe("dimmed");
    expect(emphasis.get("a-b")).toBe("dimmed");
  });

  it("does not chain through an end made bright by rule 3", () => {
    const machine = toy([{ focus: ["a-b"] }]);
    const emphasis = machine.state(0).emphasis;
    expect(emphasis.get("a")).toBe("focused");
    expect(emphasis.get("b")).toBe("focused");
    expect(emphasis.get("inner")).toBe("dimmed");
    expect(emphasis.get("frame")).toBe("focused");
  });

  it("lights a dimmed container whose bright part is deeper inside", () => {
    const machine = toy([{ focus: ["inner"] }]);
    const emphasis = machine.state(0).emphasis;
    expect(emphasis.get("a")).toBe("focused");
    expect(emphasis.get("frame")).toBe("focused");
    expect(emphasis.get("b")).toBe("dimmed");
  });

  it("in flow, focusing a node brightens the inner flow of an inner node", () => {
    const scene = {
      version: 1,
      template: "flow",
      title: "Deep",
      nodes: [
        { id: "client", kind: "client", label: "Client" },
        { id: "api", kind: "service", label: "API", inside: { nodes: [{ id: "router", kind: "function", label: "router" }, { id: "orders", kind: "service", label: "orders", inside: { nodes: [{ id: "load", kind: "function", label: "load" }] } }], edges: [{ from: "router", to: "orders" }] } },
      ],
      edges: [{ from: "client", to: "api" }],
      steps: [{ open: "api", focus: ["api"] }],
    };
    const emphasis = flowEngine(scene).state(0).emphasis;
    expect(emphasis.get("load")).toBe("focused");
    expect(emphasis.get("router->orders")).toBe("focused");
    expect(emphasis.get("client")).toBe("dimmed");
  });

  it("computes nothing dimmed without focus", () => {
    const machine = toy([{}]);
    expect([...computeEmphasis(null, machine.index, machine.state(0).visible).values()].every((e) => e === "normal")).toBe(true);
  });
});
