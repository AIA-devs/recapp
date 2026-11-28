import { describe, expect, it } from "vitest";
import { createVizWithHost, type Viz } from "../src/runtime/viz.js";
import { seededRandom } from "./flow-fixtures.js";
import { clone, type Json } from "./helpers.js";
import { FakeHost, picture } from "./host.js";
import { loginScene, seqWith, sequenceEngine, sequenceFixture, sequenceFixtureNames, serialiseSequenceState } from "./sequence-fixtures.js";

const SCENES: [string, () => Json][] = [["sequence-login", loginScene], ["base", () => seqWith([{ at: "read" }, { at: "end", show: ["spare"] }, { at: "ask", hide: ["spare"] }, { show: ["spare"], at: "warm", focus: ["spare"] }])], ...sequenceFixtureNames().map((name): [string, () => Json] => [name, () => sequenceFixture(name)])];

const drawnMessages = (engine: ReturnType<typeof sequenceEngine>, n: number) => engine.model.messages.filter((id) => engine.state(n).drawn.has(id));

describe("the state of a sequence at any step", () => {
  it.each(SCENES)("%s: forward, backward and random jumps give the same state", (_name, load) => {
    const reference = sequenceEngine(load());
    const count = reference.stepCount;
    const expected = new Map<number, string>();
    for (let n = -1; n < count; n++) expected.set(n, JSON.stringify(serialiseSequenceState(reference.state(n))));
    const backward = sequenceEngine(load());
    for (let n = count - 1; n >= -1; n--) expect(JSON.stringify(serialiseSequenceState(backward.state(n)))).toBe(expected.get(n));
    const random = sequenceEngine(load());
    const next = seededRandom(11);
    for (let i = 0; i < 100; i++) {
      const n = Math.floor(next() * (count + 1)) - 1;
      expect(JSON.stringify(serialiseSequenceState(random.state(n)))).toBe(expected.get(n));
    }
  });

  it.each(SCENES)("%s: the state of a step does not depend on the steps after it", (_name, load) => {
    const scene = load();
    const steps = scene["steps"] as Json[];
    const full = sequenceEngine(scene);
    for (let n = 0; n < steps.length; n++) {
      const truncated = clone(scene);
      truncated["steps"] = steps.slice(0, n + 1);
      expect(serialiseSequenceState(sequenceEngine(truncated).state(n))).toEqual(serialiseSequenceState(full.state(n)));
    }
  });
});

describe("sequence-login, step by step", () => {
  const engine = sequenceEngine(loginScene());

  it("step -1 and step 0: the participants, no messages, the cursor at start", () => {
    for (const n of [-1, 0]) {
      expect(engine.state(n).lasting).toEqual({ at: "start", reached: 0 });
      expect(drawnMessages(engine, n)).toEqual([]);
      expect([...engine.state(n).drawn].sort()).toEqual(["api", "auth", "browser", "db"]);
    }
    expect(engine.state(-1).objects.get("auth")?.mark).toBe("changed");
    expect(engine.state(-1).objects.get("save")?.mark).toBe("added");
    expect(engine.state(-1).objects.get("pair")?.mark).toBe("changed");
  });

  it("step 1: the cursor at pair draws login, save and pair, with a callout on pair", () => {
    expect(engine.state(1).lasting).toEqual({ at: "pair", reached: 3 });
    expect(drawnMessages(engine, 1)).toEqual(["login", "save", "pair"]);
    expect(engine.state(1).callouts).toEqual([{ at: "pair", text: "Access: 15 min. Refresh: 30 days" }]);
    expect(engine.state(1).visible.has("call")).toBe(false);
  });

  it("step 2: up to expired, and the API fails", () => {
    expect(drawnMessages(engine, 2)).toEqual(["login", "save", "pair", "call", "expired"]);
    expect(engine.state(2).objects.get("api")?.status).toBe("error");
    expect(engine.state(2).callouts).toEqual([]);
  });

  it("step 3: up to newpair, the API idle again, focus on the new exchange", () => {
    const state = engine.state(3);
    expect(drawnMessages(engine, 3)).toEqual(["login", "save", "pair", "call", "expired", "refresh", "check", "rotate", "newpair"]);
    expect(state.objects.get("api")?.status).toBe("idle");
    const focused = [...state.emphasis].filter(([, e]) => e === "focused").map(([id]) => id).sort();
    expect(focused).toEqual(["auth", "browser", "check", "db", "newpair", "refresh", "rotate"]);
    expect(state.emphasis.get("api")).toBe("dimmed");
    expect(state.emphasis.get("login")).toBe("dimmed");
    expect(state.emphasis.get("retry")).toBe("dimmed");
  });

  it("step 4: at end every message is drawn and ok pulses; focus is gone", () => {
    const state = engine.state(4);
    expect(drawnMessages(engine, 4)).toEqual(engine.model.messages);
    expect(state.pulse).toEqual(["ok"]);
    expect(state.focus).toBeNull();
    expect([...state.emphasis.values()].every((e) => e === "normal")).toBe(true);
  });
});

describe("the cursor and visibility (section 6, 3.5)", () => {
  it("the cursor may move back: messages after it are not drawn", () => {
    const engine = sequenceEngine(seqWith([{ at: "end" }, { at: "read" }, { at: "start" }, {}]));
    expect(drawnMessages(engine, 0)).toEqual(["ask", "read", "rows", "think", "answer"]);
    expect(drawnMessages(engine, 1)).toEqual(["ask", "read"]);
    expect(drawnMessages(engine, 2)).toEqual([]);
    expect(engine.state(3).lasting.at).toBe("start");
  });

  it("a message is drawn only while both its participants are drawn", () => {
    const engine = sequenceEngine(seqWith([{ at: "end" }, { show: ["spare"] }, { hide: ["api"] }, { show: ["api"], at: "rows" }]));
    expect(engine.state(0).drawn.has("warm")).toBe(false);
    expect(engine.state(1).drawn.has("warm")).toBe(true);
    expect(drawnMessages(engine, 2)).toEqual([]);
    expect(engine.state(2).objects.get("warm")?.hidden).toBe(false);
    expect(drawnMessages(engine, 3)).toEqual(["ask", "read", "rows"]);
  });

  it("a call to itself is drawn when the cursor reaches it", () => {
    const engine = sequenceEngine(seqWith([{ at: "rows" }, { at: "think" }]));
    expect(engine.state(0).drawn.has("think")).toBe(false);
    expect(engine.state(1).drawn.has("think")).toBe(true);
  });

  it("set, mark and labels last on messages, including while the cursor is before them", () => {
    const engine = sequenceEngine(seqWith([{ set: { rows: { status: "error", label: "no rows" } }, mark: { rows: "added" } }, { at: "end" }, { mark: { rows: "none" }, set: { rows: { status: null } } }]));
    expect(engine.state(0).objects.get("rows")).toMatchObject({ status: "error", label: "no rows", mark: "added" });
    expect(engine.state(1).objects.get("rows")).toMatchObject({ status: "error", label: "no rows", mark: "added" });
    expect(engine.state(2).objects.get("rows")).toMatchObject({ status: "idle", label: "no rows", mark: null });
  });
});

describe("focus on a sequence (3.4)", () => {
  it("a focused message brightens its two participants, and nothing else", () => {
    const state = sequenceEngine(seqWith([{ at: "end", focus: ["read"] }])).state(0);
    const focused = [...state.emphasis].filter(([, e]) => e === "focused").map(([id]) => id).sort();
    expect(focused).toEqual(["api", "db", "read"]);
  });

  it("two focused participants brighten every message between them, calls to themselves included", () => {
    const state = sequenceEngine(seqWith([{ at: "end", focus: ["api", "db"] }])).state(0);
    const focused = [...state.emphasis].filter(([, e]) => e === "focused").map(([id]) => id).sort();
    expect(focused).toEqual(["api", "db", "read", "rows", "think"]);
  });

  it("messages beyond the cursor count in the dimming too", () => {
    const state = sequenceEngine(seqWith([{ at: "ask", focus: ["ask"] }])).state(0);
    expect(state.emphasis.get("rows")).toBe("dimmed");
  });
});

async function flush(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

async function playTo(host: FakeHost, viz: Viz, n: number): Promise<void> {
  let done = false;
  void viz.setStep(n).then(() => (done = true));
  for (let i = 0; i < 2000 && !done; i++) {
    host.frame(40);
    await flush();
  }
  if (!done) throw new Error(`step ${String(n)} did not end`);
}

function svgOf(container: HTMLElement): Element {
  const svg = container.querySelector("svg");
  if (!svg) throw new Error("no svg");
  return svg;
}

describe("the picture of a step is the same by a jump and by playing through", () => {
  it.each(SCENES.filter(([name]) => name !== "hard-10x40"))("%s", { timeout: 60000 }, async (_name, load) => {
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const viz = createVizWithHost(host, container, load(), { step: -1, motion: "full" });
    host.frame();
    let before = picture(svgOf(container));
    for (let n = 0; n < viz.steps.length; n++) {
      await playTo(host, viz, n);
      viz.seek(n, viz.steps[n]?.minMs ?? 0);
      host.frame();
      const jumpHost = new FakeHost(1280, 720);
      const jumpContainer = jumpHost.container();
      const jump = createVizWithHost(jumpHost, jumpContainer, load(), { step: -1, motion: "full" });
      jumpHost.frame();
      jump.setStep(n, { animate: false });
      jump.seek(n, jump.steps[n]?.minMs ?? 0);
      jumpHost.frame();
      const played = picture(svgOf(container));
      expect(played, `step ${String(n)}`).toBe(picture(svgOf(jumpContainer)));
      if ((viz.steps[n]?.actions.length ?? 0) > 0) expect(played, `step ${String(n)} changes the picture`).not.toBe(before);
      before = played;
      jump.destroy();
    }
    viz.destroy();
  });

  it("and by jumping backward to a step whose cursor is behind", { timeout: 30000 }, () => {
    const scene = seqWith([{ at: "end" }, { at: "read" }, { at: "start" }, { at: "rows" }]);
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const viz = createVizWithHost(host, container, scene, { step: 0 });
    host.frame();
    viz.setStep(3, { animate: false });
    host.frame();
    viz.setStep(1, { animate: false });
    viz.seek(1, viz.steps[1]?.minMs ?? 0);
    host.frame();
    const other = new FakeHost(1280, 720);
    const otherContainer = other.container();
    const fresh = createVizWithHost(other, otherContainer, scene, { step: 1 });
    other.frame();
    fresh.seek(1, fresh.steps[1]?.minMs ?? 0);
    other.frame();
    expect(picture(svgOf(container))).toBe(picture(svgOf(otherContainer)));
  });
});
