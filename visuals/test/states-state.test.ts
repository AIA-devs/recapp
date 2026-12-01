import { describe, expect, it } from "vitest";
import { listSteps } from "../src/scenes.js";
import { schedule } from "../src/core/timeline.js";
import { takenLook, tokenGhosts } from "../src/templates/states/frame.js";
import { example, type Json } from "./helpers.js";
import { orderScene, statesEngine, withSteps } from "./states-fixtures.js";

function actions(input: unknown, step: number): string[] {
  return (listSteps(input)[step]?.actions ?? []).map((a) => `${a.id} ${String(a.start)}+${String(a.duration)}${a.targets.length > 0 ? ` [${a.targets.join(",")}]` : ""}`);
}

function minMs(input: unknown): number[] {
  return listSteps(input).map((step) => step.minMs);
}

describe("states: the token's position P(N) and the route Route(N) (section 5)", () => {
  const steps: Json[] = [
    { say: "Nothing yet." },
    { at: "created" },
    { at: "pending", tag: "attempt 1" },
    { via: ["wait", "wait"] },
    { show: ["failed", "pending->failed", "retry", "failed->cancelled"] },
    { via: ["pending->failed", "retry"], tag: "attempt 2" },
    { at: "paid", tag: null },
    { at: "created" },
    { at: null },
  ];
  const engine = statesEngine(withSteps(steps));
  const p = (n: number) => engine.state(n).lasting.at;
  const route = (n: number) => engine.state(n).moment.route;

  it("P(-1) is null and the token is not drawn before the first step", () => {
    expect(p(-1)).toBeNull();
    expect(p(0)).toBeNull();
    expect(engine.state(-1).lasting.tag).toBeNull();
  });

  it("at puts the token on a state; via leaves it on the to of its last transition; nothing else keeps it", () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8].map(p)).toEqual(["created", "pending", "pending", "pending", "pending", "paid", "created", null]);
  });

  it("the route: via as written, one visible transition from P(N-1) to P(N), otherwise empty", () => {
    expect(route(1)).toEqual([]);
    expect(route(2)).toEqual(["created->pending"]);
    expect(route(3)).toEqual(["wait", "wait"]);
    expect(route(4)).toEqual([]);
    expect(route(5)).toEqual(["pending->failed", "retry"]);
    expect(route(6)).toEqual(["pending->paid"]);
    expect(route(7)).toEqual([]);
    expect(route(8)).toEqual([]);
  });

  it("the tag lasts until a later step changes it, and null removes it", () => {
    expect([1, 2, 3, 4, 5, 6, 7].map((n) => engine.state(n).lasting.tag)).toEqual([null, "attempt 1", "attempt 1", "attempt 1", "attempt 2", null, null]);
  });

  it("at naming the state the token is on changes nothing, and a loop is taken only through via", () => {
    const same = statesEngine(withSteps([{ at: "pending" }, { at: "pending" }]));
    expect(same.state(1).moment.route).toEqual([]);
    expect(same.seeds(1).filter((seed) => ["move", "place"].includes(seed.kind))).toEqual([]);
  });

  it("a step is a state: the state at N does not depend on the steps shown before, only on the scene and N", () => {
    const fresh = statesEngine(withSteps(steps));
    for (let n = 8; n >= -1; n--) {
      expect(fresh.state(n).lasting).toEqual(engine.state(n).lasting);
      expect(fresh.state(n).moment).toEqual(engine.state(n).moment);
    }
  });
});

describe("states: actions and minMs (sections 8 and 14)", () => {
  it("states-order-payment: minMs of every step equals the worked numbers", () => {
    expect(minMs(example("states-order-payment"))).toEqual([0, 800, 1500, 1500, 1600, 2700, 1500, 1200, 1600, 2300]);
  });

  it("states-live-socket: minMs of every step equals the worked numbers", () => {
    expect(minMs(example("states-live-socket"))).toEqual([800, 1500, 1500, 1600, 3900, 1500, 2300, 1500, 3500]);
  });

  it("states-order-payment steps[4]: new objects appear and the token jumps at T1; a jump has no waiting change", () => {
    expect(actions(example("states-order-payment"), 4)).toEqual([
      "appear:failed 0+800 [failed]",
      "appear:pending->failed 0+800 [pending->failed]",
      "appear:retry 0+800 [retry]",
      "appear:give-up 0+800 [give-up]",
      "set:cancelled 0+800 [cancelled]",
      "mark:old-cancel 0+800 [old-cancel]",
      "focus 0+800 [failed,pending->failed,retry,give-up]",
      "title 0+300",
      "place 800+800 [pending]",
    ]);
  });

  it("states-order-payment steps[5]: one move of two segments, a waiting pulse and a tag that waits for the move", () => {
    expect(actions(example("states-order-payment"), 5)).toEqual(["focus 0+800", "callout:0 0+300 [retry]", "move 0+2400 [pending->failed,retry]", "pulse:failed 1200+300 [failed]", "tag 2400+300"]);
  });

  it("states-live-socket steps[4]: a loop taken twice is listed twice; the start state counts only where a segment ends", () => {
    expect(actions(example("states-live-socket"), 4)).toEqual([
      "set:open 0+800 [open]",
      "focus 0+800",
      "callout:0 0+300 [try-again]",
      "move 0+3600 [open->reconnecting,try-again,try-again]",
      "pulse:reconnecting 1200+300 [reconnecting]",
      "tag 3600+300",
    ]);
  });

  it("states-live-socket steps[8]: a camera action moves T0 and the move starts at T1", () => {
    expect(actions(example("states-live-socket"), 8)).toEqual(["camera 0+800", "set:offline 800+800 [offline]", "move 800+2400 [online,connecting->open]", "set:open 3200+300 [open]"]);
  });

  it("a tag without a move starts at T1; place targets nothing when the token leaves", () => {
    const scene = withSteps([{ at: "created", tag: "one" }, { tag: "two" }, { at: null }]);
    expect(actions(scene, 0)).toEqual(["place 0+800 [created]", "tag 0+300"]);
    expect(actions(scene, 1)).toEqual(["tag 0+300"]);
    expect(actions(scene, 2)).toEqual(["place 0+800"]);
  });

  it("retime: moving the move carries its waiting changes and the tag with it, unless they are retimed themselves", () => {
    const engine = statesEngine(example("states-order-payment"));
    const seeds = engine.seeds(5);
    const moved = schedule(seeds, { retiming: new Map([["move", 500]]), kinds: engine.kinds });
    expect(moved.byId.get("pulse:failed")?.start).toBe(1700);
    expect(moved.byId.get("tag")?.start).toBe(2900);
    const own = schedule(seeds, { retiming: new Map([["move", 500], ["tag", 100]]), kinds: engine.kinds });
    expect(own.byId.get("tag")?.start).toBe(100);
  });

  it("reduced motion: every action is a 200 ms fade, and the waiting changes and the tag start at T0", () => {
    const engine = statesEngine(example("states-order-payment"));
    const reduced = schedule(engine.seeds(5), { motion: "reduced", kinds: engine.kinds });
    expect(reduced.byId.get("move")).toMatchObject({ start: 0, duration: 200 });
    expect(reduced.byId.get("tag")).toMatchObject({ start: 0, duration: 200 });
    expect(reduced.byId.get("pulse:failed")).toMatchObject({ start: 0, duration: 200 });
  });
});

describe("states: the token and the taken look at time t (sections 8.2 to 8.4)", () => {
  const engine = statesEngine(example("states-order-payment"));
  const timeline = (step: number, motion: "full" | "reduced" = "full") => schedule(engine.seeds(step), { motion, kinds: engine.kinds });

  it("a move: the token rests before it, travels each segment along the curve, and rests after it with the cross-faded tag", () => {
    const tl = timeline(5);
    expect(tokenGhosts(engine.machine, 5, 0, tl, "full")).toEqual([{ at: { kind: "path", transition: "pending->failed", fraction: 0 }, tag: { from: null, to: null, p: 1 }, opacity: 1 }]);
    const mid = tokenGhosts(engine.machine, 5, 1800, tl, "full")[0];
    expect(mid?.at).toEqual({ kind: "path", transition: "retry", fraction: 0.5 });
    expect(mid?.tag).toEqual({ from: null, to: null, p: 1 });
    expect(tokenGhosts(engine.machine, 5, 2550, tl, "full")).toEqual([{ at: { kind: "rest", state: "pending" }, tag: { from: null, to: "retry 1", p: 0.5 }, opacity: 1 }]);
    expect(tokenGhosts(engine.machine, 5, 9000, tl, "full")).toEqual([{ at: { kind: "rest", state: "pending" }, tag: { from: null, to: "retry 1", p: 1 }, opacity: 1 }]);
  });

  it("a jump: the token fades out at P(N-1) with its old tag and in at P(N) with the new one", () => {
    const tl = timeline(8);
    const ghosts = tokenGhosts(engine.machine, 8, 1200, tl, "full");
    expect(ghosts).toEqual([
      { at: { kind: "rest", state: "shipped" }, tag: { from: null, to: null, p: 1 }, opacity: 0.5 },
      { at: { kind: "rest", state: "failed" }, tag: { from: "attempt 3", to: "attempt 3", p: 1 }, opacity: 0.5 },
    ]);
  });

  it("reduced motion: a route back to the same state keeps the token in place; plates fill during the 200 ms", () => {
    const tl = timeline(5, "reduced");
    expect(tokenGhosts(engine.machine, 5, 100, tl, "reduced")).toEqual([{ at: { kind: "rest", state: "pending" }, tag: { from: null, to: "retry 1", p: 0.5 }, opacity: 1 }]);
    expect(Object.fromEntries(takenLook(engine.machine, 5, 100, tl, "reduced"))).toEqual({ "pending->failed": 0.5, retry: 0.5 });
  });

  it("taken plates fill in the first 300 ms of their first segment, and the plates of the step before fade out", () => {
    const tl = timeline(5);
    expect(Object.fromEntries(takenLook(engine.machine, 5, 150, tl, "full"))).toEqual({ "pending->failed": 0.5, retry: 0 });
    expect(Object.fromEntries(takenLook(engine.machine, 5, 1350, tl, "full"))).toEqual({ "pending->failed": 1, retry: 0.5 });
    const next = timeline(6);
    expect(Object.fromEntries(takenLook(engine.machine, 6, 150, next, "full"))).toEqual({ "pending->failed": 0.5, retry: 0.5, "pending->paid": 0.5 });
    expect(Object.fromEntries(takenLook(engine.machine, 6, 400, next, "full"))).toEqual({ "pending->paid": 1 });
  });

  it("a transition taken twice fills once, at its first segment", () => {
    const socket = statesEngine(example("states-live-socket"));
    const tl = schedule(socket.seeds(4), { kinds: socket.kinds });
    expect(takenLook(socket.machine, 4, 1350, tl, "full").get("try-again")).toBe(0.5);
    expect(takenLook(socket.machine, 4, 2550, tl, "full").get("try-again")).toBe(1);
  });

  it("jump to any step: the settled frame shows P(N), the tag of step N and nothing that leaves from step N-1", () => {
    const fresh = statesEngine(example("states-order-payment"));
    for (const step of [9, 2, 5, 0, 8]) {
      const tl = schedule(fresh.seeds(step), { kinds: fresh.kinds });
      const frame = fresh.frame(step, tl.runEnd, tl, "full");
      const at = fresh.state(step).lasting.at;
      expect(frame.tokens).toEqual(at === null ? [] : [{ at: { kind: "rest", state: at }, tag: expect.objectContaining({ to: fresh.state(step).lasting.tag, p: 1 }) as unknown, opacity: 1 }]);
      for (const id of fresh.state(step).moment.route) expect(frame.taken.get(id)).toBe(1);
      for (const id of fresh.state(step - 1).moment.route) if (!fresh.state(step).moment.route.includes(id)) expect(frame.taken.get(id) ?? 0).toBe(0);
    }
  });
});

describe("states: visibility of lines and focus (sections 4 and 6)", () => {
  it("a transition is drawn only while both its states are; hiding a state keeps the transition's own hidden value", () => {
    const engine = statesEngine(withSteps([{ at: "created" }, { show: ["failed", "pending->failed"] }, { hide: ["failed"] }, { show: ["failed"] }]));
    expect(engine.state(1).drawn.has("pending->failed")).toBe(true);
    expect(engine.state(2).drawn.has("pending->failed")).toBe(false);
    expect(engine.state(2).objects.get("pending->failed")?.hidden).toBe(false);
    expect(engine.state(3).drawn.has("pending->failed")).toBe(true);
    const seeds = engine.seeds(2).map((seed) => seed.id);
    expect(seeds).toContain("disappear:failed");
    expect(seeds).toContain("disappear:pending->failed");
  });

  it("focus on a transition brightens its ends; focus on both ends brightens the transition", () => {
    const engine = statesEngine(withSteps([{ at: "created", focus: ["created->pending"] }, { focus: ["pending", "paid"] }]));
    expect(engine.state(0).emphasis.get("pending")).toBe("focused");
    expect(engine.state(0).emphasis.get("paid")).toBe("dimmed");
    expect(engine.state(1).emphasis.get("pending->paid")).toBe("focused");
    expect(engine.state(1).emphasis.get("created->pending")).toBe("dimmed");
  });

  it("the initial scene: every state and transition as defined", () => {
    const engine = statesEngine(orderScene());
    expect([...engine.state(-1).drawn].sort()).toEqual(["cancelled", "created", "created->pending", "paid", "pending", "pending->paid", "wait"]);
  });
});
