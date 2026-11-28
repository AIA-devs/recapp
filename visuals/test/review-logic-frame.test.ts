import { describe, expect, it } from "vitest";
import type { StepFields } from "../src/core/fold.js";
import { IssueSink } from "../src/core/issues.js";
import { StepMachine, type TemplateHooks } from "../src/core/machine.js";
import { ObjectIndex, type ObjectType, type SceneObject } from "../src/core/objects.js";
import { STATUSES } from "../src/core/schema.js";

const TYPES: ObjectType[] = [
  { name: "bucket", line: false, hideable: true, label: "required", patch: { status: STATUSES, badge: true, label: true, sublabel: false } },
  { name: "item", line: false, hideable: true, label: "required", patch: { status: null, badge: true, label: true, sublabel: false } },
  { name: "link", line: true, hideable: false, label: "absent", patch: { status: null, badge: false, label: false, sublabel: false } },
];

function object(id: string, type: string, order: number, extra: Partial<SceneObject> = {}): SceneObject {
  return { id, type, order, path: [], containers: [], ends: null, label: id, sublabel: null, hidden: false, change: null, ...extra };
}

interface BucketStep extends StepFields {
  move?: string;
}

interface BucketLasting {
  holder: string;
}

function buckets(steps: BucketStep[], hooks: Partial<TemplateHooks<BucketStep, BucketLasting, null>> = {}) {
  const index = new ObjectIndex(TYPES);
  index.add(object("b1", "bucket", 0));
  index.add(object("b2", "bucket", 1));
  index.add(object("x", "item", 2, { containers: ["b1"] }));
  index.add(object("x-b1", "link", 3, { ends: ["x", "b1"] }));
  index.seal();
  return new StepMachine<SceneObject, BucketStep, BucketLasting, null>(index, steps, {
    initial: () => ({ holder: "b1" }),
    lasting: (previous, step) => ({ holder: step.move ?? previous.holder }),
    moment: () => null,
    ...hooks,
  });
}

describe("review: 3.10 point 3, a container whose parts change from step to step", () => {
  it("visibility and focus use the container of the current step", () => {
    const machine = buckets([{}, { move: "b2", focus: ["b2"] }, { hide: ["b2"] }, { hide: ["b1"], show: ["b2"] }], {
      containers: (id, lasting) => (id === "x" ? [lasting.holder] : undefined),
    });
    expect(machine.state(1).lasting.holder).toBe("b2");
    expect(machine.state(1).emphasis.get("x")).toBe("focused");
    expect(machine.state(2).visible.has("x")).toBe(false);
    expect(machine.state(3).visible.has("x")).toBe(true);
  });
});

describe("review: 3.10 point 12, a template's own hints on the shared checks", () => {
  it("a template can say why a type cannot be shown, with a hint, without copying the shared check", () => {
    const machine = buckets([{ show: ["x-b1"] }], {
      nameable: (id, field) => (id === "x-b1" && (field === "show" || field === "hide") ? "A link cannot be shown or hidden by itself." : undefined),
    });
    const sink = new IssueSink();
    machine.refs(sink).checkCommon(0, machine.steps[0] as BucketStep);
    expect(sink.errors).toHaveLength(1);
    expect(sink.errors[0]?.message).toBe("A link cannot be shown or hidden by itself.");
    expect(sink.errors[0]?.hint).toBeDefined();
  });

  it("the shared hint for show and hide names the types in plain words", () => {
    const index = new ObjectIndex([
      { name: "ask", line: false, hideable: true, label: "required", patch: { status: null, badge: true, label: true, sublabel: false } },
      { name: "work", line: false, hideable: true, label: "required", patch: { status: STATUSES, badge: true, label: true, sublabel: false } },
      { name: "link", line: true, hideable: false, label: "absent", patch: { status: null, badge: false, label: false, sublabel: false } },
    ]);
    index.add(object("a", "ask", 0));
    index.add(object("w", "work", 1));
    index.add(object("a->w", "link", 2, { ends: ["a", "w"] }));
    index.seal();
    const machine = new StepMachine<SceneObject, StepFields, null, null>(index, [{ hide: ["a->w"] }], { initial: () => null, lasting: () => null, moment: () => null });
    const sink = new IssueSink();
    machine.refs(sink).checkCommon(0, machine.steps[0] as StepFields);
    expect(sink.errors[0]?.hint ?? "").not.toContain("works");
  });
});

describe("review: SPEC 3.4, a status set to null returns to the status the template derives", () => {
  it("a pipeline-like template that derives ok for a stage gets ok back after status null", () => {
    interface CursorStep extends StepFields {
      at?: string;
    }
    const index = new ObjectIndex(TYPES);
    index.add(object("s1", "bucket", 0));
    index.add(object("s2", "bucket", 1));
    index.seal();
    const order = ["s1", "s2"];
    const machine = new StepMachine<SceneObject, CursorStep, { at: string | null }, null>(index, [{ at: "s2" }, { set: { s1: { status: "error" } } }, { set: { s1: { status: null } } }], {
      initial: () => ({ at: null }),
      lasting: (previous, step, objects) => {
        const at = step.at ?? previous.at;
        order.forEach((id, i) => {
          const state = objects.get(id);
          if (state && at !== null) state.status = i < order.indexOf(at) ? "ok" : id === at ? "active" : "idle";
        });
        return { at };
      },
      moment: () => null,
    });
    expect(machine.state(0).objects.get("s1")?.status).toBe("ok");
    expect(machine.state(1).objects.get("s1")?.status).toBe("error");
    expect(machine.state(2).objects.get("s1")?.status).toBe("ok");
  });
});
