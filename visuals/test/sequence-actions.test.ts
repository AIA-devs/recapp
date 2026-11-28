import { describe, expect, it } from "vitest";
import type { StepInfo } from "../src/core/program.js";
import { listSteps } from "../src/scenes.js";
import { schedule } from "../src/core/timeline.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { FakeHost } from "./host.js";
import type { Json } from "./helpers.js";
import { loginScene, seqWith, sequenceEngine } from "./sequence-fixtures.js";

function rows(steps: readonly StepInfo[], n: number): { rows: string[]; minMs: number } {
  const step = steps[n];
  if (!step) throw new Error(`no step ${String(n)}`);
  return { rows: step.actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`), minMs: step.minMs };
}

function table(steps: Json[], n: number, scene?: Json): { rows: string[]; minMs: number } {
  return rows(listSteps(seqWith(steps, scene)), n);
}

describe("sequence-login: the actions of every step", () => {
  const steps = listSteps(loginScene());

  it("step 0 has none", () => expect(rows(steps, 0)).toEqual({ rows: [], minMs: 0 }));

  it("step 1: the three messages one after another from T1, the callout on pair waiting for it (section 6)", () =>
    expect(rows(steps, 1)).toEqual({
      rows: ["message:login [login] 0+500", "message:save [save] 500+500", "message:pair [pair] 1000+500", "callout:0 [pair] 1500+300"],
      minMs: 1800,
    }));

  it("step 2: the set at T0 and two messages", () =>
    expect(rows(steps, 2)).toEqual({
      rows: ["set:api [api] 0+800", "message:call [call] 0+500", "message:expired [expired] 500+500"],
      minMs: 1000,
    }));

  it("step 3: set and focus at T0, four messages", () =>
    expect(rows(steps, 3)).toEqual({
      rows: ["set:api [api] 0+800", "focus [refresh,check,rotate,newpair] 0+800", "message:refresh [refresh] 0+500", "message:check [check] 500+500", "message:rotate [rotate] 1000+500", "message:newpair [newpair] 1500+500"],
      minMs: 2000,
    }));

  it("step 4: the focus ends, the last two messages, and ok pulses once it is drawn", () =>
    expect(rows(steps, 4)).toEqual({
      rows: ["focus [] 0+800", "message:retry [retry] 0+500", "message:ok [ok] 500+500", "pulse:ok [ok] 1000+300"],
      minMs: 1300,
    }));

  it("chapters, titles and narration", () => {
    expect(steps.map((s) => s.part)).toEqual(["Logging in", "Logging in", "Fifteen minutes later", "Fifteen minutes later", "Fifteen minutes later"]);
    expect(steps.map((s) => s.chapterStart)).toEqual([true, false, true, false, false]);
    expect(steps.every((s) => s.title === null && typeof s.say === "string")).toBe(true);
  });

  it("viz.steps is the same list", () => {
    const host = new FakeHost();
    const viz = createVizWithHost(host, host.container(), loginScene());
    expect(viz.steps).toEqual(steps);
    viz.destroy();
  });
});

describe("the message action of 3.8 for each kind of step", () => {
  it("the cursor alone: messages from 0, 500 ms each, in array order", () =>
    expect(table([{ at: "rows" }], 0)).toEqual({ rows: ["message:ask [ask] 0+500", "message:read [read] 500+500", "message:rows [rows] 1000+500"], minMs: 1500 }));

  it("a cursor that does not move has no message actions", () => expect(table([{ at: "read" }, { at: "read", say: "Again." }], 1)).toEqual({ rows: [], minMs: 0 }));

  it("the cursor moving back: messages vanish at 0 with no action", () => expect(table([{ at: "end" }, { at: "ask" }], 1)).toEqual({ rows: [], minMs: 0 }));

  it("the cursor moving back and forth again draws the passed messages again", () =>
    expect(table([{ at: "rows" }, { at: "ask" }, { at: "read" }], 2)).toEqual({ rows: ["message:read [read] 0+500"], minMs: 500 }));

  it("messages wait for what appears: T1 = T0 + 800", () =>
    expect(table([{ at: "answer" }, { at: "end", show: ["spare"] }], 1)).toEqual({ rows: ["appear:spare [spare] 0+800", "message:warm [warm] 800+500"], minMs: 1300 }));

  it("with a camera move, T0 is 800 and messages start there", () =>
    expect(table([{ at: "ask" }, { at: "rows", camera: ["api", "db"], set: { db: { status: "busy" } } }], 1)).toEqual({
      rows: ["camera [api,db] 0+800", "set:db [db] 800+800", "message:read [read] 800+500", "message:rows [rows] 1300+500"],
      minMs: 1800,
    }));

  it("with a camera move and an appear, messages start at 1600", () =>
    expect(table([{ at: "answer" }, { at: "end", camera: ["api", "spare"], show: ["spare"] }], 1)).toEqual({
      rows: ["camera [api,spare] 0+800", "appear:spare [spare] 800+800", "message:warm [warm] 1600+500"],
      minMs: 2100,
    }));

  it("a message the cursor passes while one of its participants is hidden is not drawn, so it has no action", () =>
    expect(table([{ at: "ask" }, { at: "end" }], 1)).toEqual({ rows: ["message:read [read] 0+500", "message:rows [rows] 500+500", "message:think [think] 1000+500", "message:answer [answer] 1500+500"], minMs: 2000 }));

  it("a participant that appears brings the messages already passed with their own appear", () =>
    expect(table([{ at: "end" }, { show: ["spare"] }], 1)).toEqual({ rows: ["appear:spare [spare] 0+800", "appear:warm [warm] 0+800"], minMs: 800 }));

  it("a participant that is hidden takes its messages with their own disappear", () =>
    expect(table([{ at: "end" }, { hide: ["db"] }], 1)).toEqual({ rows: ["disappear:db [db] 0+800", "disappear:read [read] 0+800", "disappear:rows [rows] 0+800"], minMs: 800 }));

  it("a message whose participant appears in the step that passes it is carried by its message action, not by an appear", () =>
    expect(table([{ at: "answer" }, { show: ["spare"], at: "warm" }], 1).rows).toEqual(["appear:spare [spare] 0+800", "message:warm [warm] 800+500"]));

  it("a pulse, a mark and a set on a participant do not wait for messages", () =>
    expect(table([{}, { at: "rows", pulse: ["db"], mark: { db: "changed" }, set: { db: { badge: "1 row" } } }], 1).rows).toEqual([
      "set:db [db] 0+800",
      "mark:db [db] 0+800",
      "pulse:db [db] 0+300",
      "message:ask [ask] 0+500",
      "message:read [read] 500+500",
      "message:rows [rows] 1000+500",
    ]));

  it("every mark entry on a message is a mark action at T0, also before the cursor reaches it", () => {
    expect(table([{ at: "read", mark: { read: "added", rows: "removed" } }], 0).rows).toEqual(["mark:rows [rows] 0+800", "message:ask [ask] 0+500", "message:read [read] 500+500", "mark:read [read] 1000+300"]);
    expect(table([{ at: "end" }, { mark: { read: "none" } }], 1).rows).toEqual(["mark:read [read] 0+800"]);
    expect(table([{ at: "end", mark: { read: "changed" } }, { mark: { read: "none" } }], 1).rows).toEqual(["mark:read [read] 0+800"]);
  });

  it("focus has an action when the dimming changes, messages beyond the cursor included", () => {
    expect(table([{ at: "ask", focus: ["ask"] }], 0).rows).toEqual(["focus [ask] 0+800", "message:ask [ask] 0+500"]);
    expect(table([{ at: "ask", focus: ["ask"] }, { at: "ask", focus: ["ask"] }], 1).rows).toEqual([]);
  });

  it("a callout, a pulse, a set and a mark on a message the cursor passes wait until it is drawn (section 6)", () =>
    expect(table([{ at: "read", callout: [{ at: "read", text: "Here." }, { at: "api", text: "There." }], pulse: ["read"], set: { read: { status: "active" } }, mark: { read: "added" } }], 0)).toEqual({
      rows: [
        "callout:1 [api] 0+300",
        "message:ask [ask] 0+500",
        "message:read [read] 500+500",
        "set:read [read] 1000+300",
        "mark:read [read] 1000+300",
        "pulse:read [read] 1000+300",
        "callout:0 [read] 1000+300",
      ],
      minMs: 1300,
    }));

  it("on a message drawn at an earlier step they do not wait", () =>
    expect(table([{ at: "read" }, { at: "rows", callout: [{ at: "read", text: "Here." }], pulse: ["read"] }], 1).rows).toEqual(["pulse:read [read] 0+300", "callout:0 [read] 0+300", "message:rows [rows] 0+500"]));

  it("a title is an action of 300 ms", () => expect(table([{ title: "Who", at: "ask" }], 0).rows).toEqual(["title [] 0+300", "message:ask [ask] 0+500"]));
});

describe("reduced motion and retime", () => {
  const engine = sequenceEngine(seqWith([{ at: "ask" }, { at: "end", show: ["spare"], camera: ["api", "spare"] }]));

  it("with reduced motion every message is a fade of 200 ms at T0", () => {
    const timeline = schedule(engine.seeds(1), { motion: "reduced", kinds: engine.kinds });
    expect(timeline.actions.map((a) => `${a.id} ${String(a.start)}+${String(a.duration)}`)).toEqual([
      "camera 0+200",
      "appear:spare 800+200",
      "message:read 800+200",
      "message:rows 800+200",
      "message:think 800+200",
      "message:answer 800+200",
      "message:warm 800+200",
    ]);
  });

  it("with reduced motion a waiting callout and pulse fade in at T0 with their message", () => {
    const waiting = sequenceEngine(seqWith([{ at: "read", callout: [{ at: "read", text: "Here." }], pulse: ["read"] }]));
    const timeline = schedule(waiting.seeds(0), { motion: "reduced", kinds: waiting.kinds });
    expect(timeline.actions.map((a) => `${a.id} ${String(a.start)}+${String(a.duration)}`)).toEqual(["pulse:read 0+200", "callout:0 0+200", "message:read 0+200", "message:ask 0+200"]);
  });

  it("a retimed message takes its waiting callout with it, unless the callout is moved itself", () => {
    const waiting = sequenceEngine(seqWith([{ at: "read", callout: [{ at: "read", text: "Here." }] }]));
    const moved = schedule(waiting.seeds(0), { retiming: new Map([["message:read", 3000]]), kinds: waiting.kinds });
    expect(moved.byId.get("callout:0")?.start).toBe(3500);
    const both = schedule(waiting.seeds(0), { retiming: new Map([["message:read", 3000], ["callout:0", 100]]), kinds: waiting.kinds });
    expect(both.byId.get("callout:0")?.start).toBe(100);
  });

  it("a message action can be moved; the others keep their default start", () => {
    const timeline = schedule(engine.seeds(1), { retiming: new Map([["message:rows", 5000]]), kinds: engine.kinds });
    const start = (id: string) => timeline.byId.get(id)?.start;
    expect(start("message:read")).toBe(1600);
    expect(start("message:rows")).toBe(5000);
    expect(start("message:think")).toBe(2600);
    expect(timeline.runEnd).toBe(5500);
  });

  it("retime through the API changes viz.steps at once", () => {
    const host = new FakeHost();
    const viz = createVizWithHost(host, host.container(), loginScene());
    viz.retime(1, { "message:save": 3000 });
    expect(viz.steps[1]?.actions.find((a) => a.id === "message:save")?.start).toBe(3000);
    expect(viz.steps[1]?.minMs).toBe(3500);
    expect(() => viz.retime(1, { "message:nope": 0 })).toThrow(RangeError);
    viz.destroy();
  });
});
