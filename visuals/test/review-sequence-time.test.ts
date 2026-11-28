// Review V4 of the sequence template, round 1: state and time (3.3, 3.8, section 6).
// Every table below was computed by hand from 3.8 before it was compared with the code.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { schedule } from "../src/core/timeline.js";
import { listSteps } from "../src/index.js";
import { createVizWithHost, type Viz } from "../src/runtime/viz.js";
import { example, type Json } from "./helpers.js";
import { FakeHost, picture } from "./host.js";
import { sequenceEngine } from "./sequence-fixtures.js";

const ROOT = new URL("../", import.meta.url);

function fixture(name: string): Json {
  return JSON.parse(readFileSync(new URL(`test/fixtures/review-sequence/${name}.json`, ROOT), "utf8")) as Json;
}

function rows(input: unknown, step: number): { rows: string[]; minMs: number } {
  const info = listSteps(input)[step];
  if (!info) throw new Error(`no step ${String(step)}`);
  return { rows: info.actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`), minMs: info.minMs };
}

function worldTransform(container: HTMLElement): string {
  return container.querySelector(".rv-world")?.getAttribute("transform") ?? "";
}

describe("review V4: the actions of a step, computed by hand (3.8, section 6)", () => {
  const scene = fixture("timing");

  it("step 1: the cursor passes probe and miss while the cache is hidden, so only ask and read are drawn in", () =>
    expect(rows(scene, 1)).toEqual({ rows: ["message:ask [ask] 0+500", "message:read [read] 500+500"], minMs: 1000 }));

  it("step 2: the cache appears with the two messages it already has; rows waits for it at T1 = 800", () =>
    expect(rows(scene, 2)).toEqual({
      rows: ["appear:cache [cache] 0+800", "appear:probe [probe] 0+800", "appear:miss [miss] 0+800", "message:rows [rows] 800+500"],
      minMs: 1300,
    }));

  it("step 3: a camera move makes T0 = 800; the message starts there, and its mark and pulse wait for it (contract 0.27)", () =>
    expect(rows(scene, 3)).toEqual({
      rows: ["camera [api,db] 0+800", "message:fill [fill] 800+500", "mark:fill [fill] 1300+300", "pulse:fill [fill] 1300+300"],
      minMs: 1600,
    }));

  it("step 4: hiding the cache takes its three drawn messages with it; answer is drawn from T0 since nothing appears", () =>
    expect(rows(scene, 4)).toEqual({
      rows: ["camera [] 0+800", "disappear:cache [cache] 800+800", "disappear:probe [probe] 800+800", "disappear:miss [miss] 800+800", "disappear:fill [fill] 800+800", "message:answer [answer] 800+500"],
      minMs: 1600,
    }));

  it("step 5: the cursor moves back, so the later messages vanish at 0 with no action", () => expect(rows(scene, 5)).toEqual({ rows: ["appear:cache [cache] 0+800"], minMs: 800 }));

  it("step 6: messages passed while their participant is being hidden have no action", () => expect(rows(scene, 6)).toEqual({ rows: ["disappear:cache [cache] 0+800"], minMs: 800 }));

  it("step 7: appear first, then four messages one after another from T1 = 800, and the set on the last waits for it (contract 0.27)", () =>
    expect(rows(scene, 7)).toEqual({
      rows: [
        "appear:cache [cache] 0+800",
        "appear:probe [probe] 0+800",
        "appear:miss [miss] 0+800",
        "message:read [read] 800+500",
        "message:rows [rows] 1300+500",
        "message:fill [fill] 1800+500",
        "message:answer [answer] 2300+500",
        "set:answer [answer] 2800+300",
      ],
      minMs: 3100,
    }));

  it("step 7 with reduced motion: every action is a fade of 200 ms, and the messages start at T0 = 0", () => {
    const engine = sequenceEngine(scene);
    const timeline = schedule(engine.seeds(7), { motion: "reduced", kinds: engine.kinds });
    expect(timeline.actions.map((a) => `${a.id} ${String(a.start)}+${String(a.duration)}`)).toEqual([
      "appear:cache 0+200",
      "appear:probe 0+200",
      "appear:miss 0+200",
      "set:answer 0+200",
      "message:read 0+200",
      "message:rows 0+200",
      "message:fill 0+200",
      "message:answer 0+200",
    ]);
    expect(timeline.runEnd).toBe(200);
  });

  it("in a deck, the first step of a sequence that follows a flow cross-fades from 0 to 800 and draws its messages from 800", () => {
    const flow = { ...example("flow-two-databases"), id: "first" };
    delete (flow as Json)["version"];
    const sequence: Json = { ...fixture("timing"), id: "second" };
    delete sequence["version"];
    (sequence["steps"] as Json[])[0] = { say: "Zero.", at: "ask" };
    const deck = { version: 1, title: "Two scenes", scenes: [flow, sequence] };
    const steps = listSteps(deck);
    const first = steps.findIndex((s) => s.sceneId === "second");
    expect(rows(deck, first)).toEqual({ rows: ["scene [] 0+800", "message:ask [ask] 800+500"], minMs: 1300 });
  });
});

describe("review V4: the camera moves only with a camera action (3.4, 3.8, section 13)", () => {
  // Step 1 sets "camera": ["jobs", "ledger"]. Step 2 keeps that value and only moves the cursor, so it has no
  // camera action: the camera must stay where step 1 left it. The view fits the messages drawn between the two
  // named participants at each step, so the region changes with the cursor and the camera jumps at t = 0.
  const scene = fixture("camera-grows");

  it("the list of actions of step 2 has no camera action", () => expect(listSteps(scene)[2]?.actions.some((a) => a.kind === "camera")).toBe(false));

  it("so the camera at the start of step 2 is where the end of step 1 left it", () => {
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const viz = createVizWithHost(host, container, scene, { step: -1, motion: "full" });
    host.frame();
    viz.seek(1, viz.steps[1]?.minMs ?? 0);
    host.frame();
    const end1 = worldTransform(container);
    viz.seek(2, 0);
    host.frame();
    const start2 = worldTransform(container);
    viz.destroy();
    expect(start2).toBe(end1);
  });

  it("and a camera list fits the same region at every step, whatever the cursor (places never move, 3.4)", () => {
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const viz = createVizWithHost(host, container, scene, { step: -1, motion: "full" });
    host.frame();
    const at = (n: number) => {
      viz.seek(n, viz.steps[n]?.minMs ?? 0);
      host.frame();
      return worldTransform(container);
    };
    const one = at(1);
    const two = at(2);
    viz.destroy();
    expect(two).toBe(one);
  });
});

async function playTo(host: FakeHost, viz: Viz, n: number): Promise<void> {
  let done = false;
  void viz.setStep(n).then(() => (done = true));
  for (let i = 0; i < 2000 && !done; i++) {
    host.frame(40);
    await Promise.resolve();
    await Promise.resolve();
  }
  if (!done) throw new Error(`step ${String(n)} did not end`);
}

describe("review V4: a step is a state (3.3), with hidden participants and a cursor that moves back and forth", () => {
  it("the end of every step is the same picture by playing through and by a jump", { timeout: 60000 }, async () => {
    const scene = fixture("timing");
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const viz = createVizWithHost(host, container, scene, { step: -1, motion: "full" });
    host.frame();
    for (let n = 0; n < viz.steps.length; n++) {
      await playTo(host, viz, n);
      viz.seek(n, viz.steps[n]?.minMs ?? 0);
      host.frame();
      const other = new FakeHost(1280, 720);
      const otherContainer = other.container();
      const jump = createVizWithHost(other, otherContainer, scene, { step: -1, motion: "full" });
      other.frame();
      jump.setStep(n, { animate: false });
      jump.seek(n, jump.steps[n]?.minMs ?? 0);
      other.frame();
      expect(picture(container.querySelector("svg") as Element), `step ${String(n)}`).toBe(picture(otherContainer.querySelector("svg") as Element));
      jump.destroy();
    }
    viz.destroy();
  });
});
