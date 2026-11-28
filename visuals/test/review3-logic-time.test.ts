import { describe, expect, it } from "vitest";
import { programFrom } from "../src/scenes.js";
import type { Action } from "../src/core/timeline.js";
import { mountWithHost } from "../src/delivery.js";
import { clockOf, createVizWithHost, type Viz, type VizOptions } from "../src/runtime/viz.js";
import type { FlowEngine } from "../src/templates/flow/engine.js";
import type { FlowFrame } from "../src/templates/flow/frame.js";
import { clone, type Json } from "./helpers.js";
import { FakeHost, picture } from "./host.js";

const SLOW = { timeout: 60000 };

function deep(): Json {
  return {
    version: 1,
    template: "flow",
    title: "Two levels down",
    nodes: [
      { id: "web", kind: "client", label: "Web" },
      {
        id: "api",
        kind: "service",
        label: "API",
        inside: {
          nodes: [
            {
              id: "h",
              kind: "function",
              label: "handler",
              inside: {
                nodes: [
                  { id: "p", kind: "function", label: "parse" },
                  { id: "q", kind: "function", label: "query" },
                ],
                edges: [{ from: "p", to: "q" }],
              },
            },
            { id: "v", kind: "function", label: "validate" },
          ],
          edges: [{ from: "h", to: "v" }],
        },
      },
      { id: "db", kind: "database", label: "DB" },
      { id: "x", kind: "cache", label: "X", hidden: true },
    ],
    edges: [{ from: "web", to: "api" }, { from: "api", to: "db" }, { from: "web", to: "x" }],
    steps: [
      { title: "Start", focus: ["db"] },
      { open: "h", send: [{ path: ["p", "q"] }, { path: ["q", "p"], with: "previous" }], set: { q: { status: "busy" } }, pulse: ["p"] },
      { open: null, show: ["x"], send: [{ path: ["web", "api", "db"] }], set: { db: { badge: "+1" } } },
      { hide: ["x"] },
      { title: "End", callout: [{ at: "db", text: "Rows land here" }], pulse: ["web"] },
      { say: "Nothing new." },
    ],
  };
}

function rows(actions: readonly Action[]): string[] {
  return actions.map((a) => `${a.id} [${a.targets.join(",")}] ${String(a.start)}+${String(a.duration)}`);
}

function table(input: unknown, step: number, retiming?: Record<string, number>, motion: "full" | "reduced" = "full"): { rows: string[]; minMs: number } {
  const program = programFrom(input);
  const timeline = program.timeline(step, retiming ? new Map(Object.entries(retiming)) : undefined, motion);
  return { rows: rows(timeline.actions), minMs: timeline.runEnd };
}

function frameOf(input: unknown, step: number, t: number, motion: "full" | "reduced" = "full", retiming?: Record<string, number>): FlowFrame {
  const program = programFrom(input);
  const engine = program.scenes[0]!.engine as unknown as FlowEngine;
  return engine.frame(step, t, program.timeline(step, retiming ? new Map(Object.entries(retiming)) : undefined, motion), motion) as FlowFrame;
}

function svgOf(container: HTMLElement): string {
  return picture(container.querySelector("svg")!);
}

function seekPicture(input: unknown, step: number, ms: number, options: VizOptions = {}, retiming?: Record<string, number>): string {
  const host = new FakeHost(1280, 720);
  const container = host.container();
  const viz = createVizWithHost(host, container, input, { step: -1, ...options });
  host.frame();
  if (retiming) viz.retime(step, retiming);
  viz.seek(step, ms);
  const out = svgOf(container);
  viz.destroy();
  host.window.close();
  return out;
}

function live(input: unknown, options: VizOptions = {}): { host: FakeHost; container: HTMLElement; viz: Viz; close: () => void } {
  const host = new FakeHost(1280, 720);
  const container = host.container();
  const viz = createVizWithHost(host, container, input, options);
  host.frame();
  return {
    host,
    container,
    viz,
    close: () => {
      viz.destroy();
      host.window.close();
    },
  };
}

function shownTexts(container: HTMLElement): string[] {
  const out: string[] = [];
  const walk = (el: Element) => {
    if (el.getAttribute("visibility") === "hidden" || el.getAttribute("opacity") === "0") return;
    if (el.children.length === 0 && (el.textContent ?? "").trim() !== "") out.push((el.textContent ?? "").trim());
    for (const child of [...el.children]) walk(child);
  };
  walk(container.querySelector("svg")!);
  return out;
}

describe("review 3: an open node at depth 2, schedules by hand (3.8, section 5)", () => {
  const input = deep();

  it("the first step: focus and title", () => {
    expect(table(input, 0)).toEqual({ rows: ["focus [db] 0+800", "title [] 0+300"], minMs: 800 });
  });

  it("opening two levels at once: camera on the innermost, open outermost first, packets inside wait for the open, waiting changes follow their packets", () => {
    expect(table(input, 1)).toEqual({
      rows: ["camera [h] 0+800", "open [api,h] 0+800", "focus [] 800+800", "packet:0 [p,q] 800+2000", "packet:1 [q,p] 800+2000", "set:q [q] 2800+300", "pulse:p [p] 2800+300"],
      minMs: 3100,
    });
  });

  it("closing from depth 2 to the top: innermost first, camera back to all, an object shown at that step has no appear and makes nothing wait", () => {
    expect(table(input, 2)).toEqual({
      rows: ["camera [] 0+800", "open [h,api] 0+800", "packet:0 [web,api,db] 800+4000", "set:db [db] 4800+300"],
      minMs: 5100,
    });
  });

  it("hiding at the top level afterwards has its own disappear, and its edge goes with it", () => {
    expect(table(input, 3)).toEqual({ rows: ["disappear:x [x] 0+800", "disappear:web->x [web->x] 0+800"], minMs: 800 });
  });

  it("going up one level: only the inner node closes, and the camera fits the next open node", () => {
    const steps = clone(input);
    (steps["steps"] as Json[])[2] = { open: "api", send: [{ path: ["h", "v"] }] };
    (steps["steps"] as Json[])[3] = { open: null };
    expect(table(steps, 2)).toEqual({ rows: ["camera [api] 0+800", "open [h] 0+800", "packet:0 [h,v] 800+2000"], minMs: 2800 });
  });

  it("with reduced motion every action is a 200 ms fade at its start, waiting changes at T0", () => {
    expect(table(input, 1, undefined, "reduced")).toEqual({
      rows: ["camera [h] 0+200", "open [api,h] 0+200", "set:q [q] 800+200", "focus [] 800+200", "pulse:p [p] 800+200", "packet:0 [p,q] 800+200", "packet:1 [q,p] 800+200"],
      minMs: 1000,
    });
  });
});

describe("review 3: the frame of the depth-2 open (3.8, section 5)", () => {
  const input = deep();

  it("opening: what stops being drawn fades in the first half, the inner flow in the second, at the brightness of the step", () => {
    const early = frameOf(input, 1, 200);
    expect(early.objects.get("db")?.visible).toBeCloseTo(0.5, 6);
    expect(early.objects.get("api")?.visible).toBeCloseTo(0.5, 6);
    expect(early.objects.get("p")?.visible).toBe(0);
    expect(early.objects.get("h->v")?.visible).toBe(0);
    expect(early.objects.get("web")?.dim).toBe(1);
    const late = frameOf(input, 1, 600);
    expect(late.objects.get("db")?.visible).toBe(0);
    expect(late.objects.get("p")?.visible).toBeCloseTo(0.5, 6);
    expect(late.objects.get("p->q")?.visible).toBeCloseTo(0.5, 6);
    expect(late.objects.get("p")?.dim).toBe(0);
    expect(late.forms.get("h->v")?.stubs.get("h")).toBeCloseTo(0.5, 6);
  });

  it("packets inside fly from T0, vanish on arrival, and repeat after the run", () => {
    const mid = frameOf(input, 1, 1800);
    expect(mid.packets.map((p) => [p.key, Number(p.fraction.toFixed(6))])).toEqual([
      ["packet:0", 0.5],
      ["packet:1", 0.5],
    ]);
    expect(frameOf(input, 1, 2900).packets).toEqual([]);
    expect(frameOf(input, 1, 4000).packets).toEqual([]);
    expect(frameOf(input, 1, 5600).packets.map((p) => Number(p.fraction.toFixed(6)))).toEqual([0.5, 0.5]);
    expect(frameOf(input, 1, 8100 + 1000).packets.map((p) => Number(p.fraction.toFixed(6)))).toEqual([0.5, 0.5]);
  });

  it("loops inside: the busy dots from 0 of the step, the pulse ring from the start of its waiting action", () => {
    const f = frameOf(input, 1, 5000);
    expect(f.busyPhase).toBeCloseTo(200 / 1200, 6);
    expect(f.objects.get("p")?.pulses[0]?.phase).toBeCloseTo(1000 / 1200, 6);
    expect(f.loops).toBe(true);
    expect(frameOf(input, 1, 5000, "reduced").busyPhase).toBe(0);
  });

  it("closing from depth 2: the inner flow fades in the first half, the top level and the shown object in the second", () => {
    const early = frameOf(input, 2, 200);
    expect(early.objects.get("p")?.visible).toBeCloseTo(0.5, 6);
    expect(early.objects.get("web")?.visible).toBe(0);
    expect(early.objects.get("x")?.visible).toBe(0);
    expect(early.open.get("h")).toBe(1);
    const late = frameOf(input, 2, 600);
    expect(late.objects.get("p")?.visible).toBe(0);
    expect(late.objects.get("web")?.visible).toBeCloseTo(0.5, 6);
    expect(late.objects.get("x")?.visible).toBeCloseTo(0.5, 6);
    expect(late.objects.get("web->x")?.visible).toBeCloseTo(0.5, 6);
    expect(late.open.get("h")).toBeCloseTo(0.5, 6);
    expect(late.open.get("api")).toBeCloseTo(0.5, 6);
    expect(frameOf(input, 2, 8600).packets.map((p) => Number(p.fraction.toFixed(6)))).toEqual([0.5]);
    expect(frameOf(input, 2, 5800).packets).toEqual([]);
  });

  it("with reduced motion the open is a 200 ms cross-fade and the packets stand still at the end of their paths from their fade on", () => {
    const f = frameOf(input, 1, 100, "reduced");
    expect(f.objects.get("db")?.visible).toBeCloseTo(0.5, 6);
    expect(f.objects.get("p")?.visible).toBeCloseTo(0.5, 6);
    const fade = frameOf(input, 1, 900, "reduced");
    expect(fade.packets.map((p) => [p.still, p.fraction, Number(p.opacity.toFixed(6))])).toEqual([
      [true, 1, 0.5],
      [true, 1, 0.5],
    ]);
    expect(fade.highlight.get("p->q")).toBeCloseTo(0.5, 6);
    const settled = frameOf(input, 1, 9000, "reduced");
    expect(settled.packets.map((p) => p.opacity)).toEqual([1, 1]);
    expect(settled.objects.get("p")?.pulses[0]).toEqual({ phase: 1, opacity: 1, still: true });
    expect(settled.loops).toBe(false);
  });

  it("a busy node that is not drawn keeps no frames running once the run is over", SLOW, () => {
    const { host, viz, close } = live(input, { step: 2 });
    void viz.setStep(3);
    host.run(1200);
    expect(host.scheduled).toBe(0);
    close();
  });
});

describe("review 3: retime and seek during an open (section 11, 3.8)", () => {
  const input = deep();

  it("a later open keeps the other starts, and its waiting changes keep their packets", () => {
    expect(table(input, 1, { open: 1000 })).toEqual({
      rows: ["camera [h] 0+800", "focus [] 800+800", "packet:0 [p,q] 800+2000", "packet:1 [q,p] 800+2000", "open [api,h] 1000+800", "set:q [q] 2800+300", "pulse:p [p] 2800+300"],
      minMs: 3100,
    });
    expect(table(input, 1, { "packet:0": 0 })).toEqual({
      rows: ["camera [h] 0+800", "open [api,h] 0+800", "packet:0 [p,q] 0+2000", "focus [] 800+800", "packet:1 [q,p] 800+2000", "set:q [q] 2000+300", "pulse:p [p] 2800+300"],
      minMs: 3100,
    });
  });

  it("before a retimed open starts, the outside is still drawn and the inside is not", () => {
    const f = frameOf(input, 1, 900, "full", { open: 1000 });
    expect(f.objects.get("db")?.visible).toBe(1);
    expect(f.objects.get("p")?.visible).toBe(0);
    expect(f.open.get("h")).toBe(0);
    expect(f.packets.map((p) => p.key)).toEqual(["packet:0", "packet:1"]);
  });

  // Rewritten by the builder on the orchestrator's ruling on S2 (SPEC 0.22, 3.8): a packet inside a node is
  // drawn only while its level is drawn, so not before the opening begins, and from then on where its own
  // time puts it.
  it("a packet inside a node whose open the core moved after it is not drawn before the opening begins, then is where its own time puts it", SLOW, () => {
    const shownPackets = (container: HTMLElement) =>
      [...container.querySelectorAll(".rv-packet")].filter((el) => {
        for (let node: Element | null = el; node; node = node.parentElement) if (node.getAttribute("visibility") === "hidden" || node.getAttribute("opacity") === "0") return false;
        return true;
      });
    const { container, viz, close } = live(input, { step: -1 });
    viz.retime(1, { open: 1000 });
    viz.seek(1, 900);
    const before = shownPackets(container).length;
    viz.seek(1, 1100);
    const after = shownPackets(container).map((el) => el.getAttribute("transform"));
    close();
    const plain = live(input, { step: -1 });
    plain.viz.seek(1, 1100);
    const own = shownPackets(plain.container).map((el) => el.getAttribute("transform"));
    plain.close();
    expect(before).toBe(0);
    expect(after.length).toBe(2);
    expect(after).toEqual(own);
  });

  it("a seek inside the open, a retime of the current step, then the next seek and the clock all agree with fresh instances", SLOW, () => {
    const { host, container, viz, close } = live(input, { step: -1 });
    viz.seek(1, 400);
    expect(svgOf(container)).toBe(seekPicture(input, 1, 400));
    viz.retime(1, { open: 1000 });
    expect(rows(viz.steps[1]!.actions)).toContain("open [api,h] 1000+800");
    expect(svgOf(container)).toBe(seekPicture(input, 1, 400));
    viz.seek(1, 400);
    expect(svgOf(container)).toBe(seekPicture(input, 1, 400, {}, { open: 1000 }));
    viz.resume();
    host.frame(16);
    host.run(800);
    const t = clockOf(viz);
    viz.pause();
    expect(t).toBeGreaterThan(1100);
    expect(svgOf(container)).toBe(seekPicture(input, 1, t, {}, { open: 1000 }));
    close();
  });

  it("the whole depth-2 scene on the library's clock at rate 1.5 is the picture of seek at every checkpoint", SLOW, () => {
    const { host, container, viz, close } = live(input, { step: -1 });
    viz.setRate(1.5);
    for (let n = 0; n < 5; n++) {
      void viz.setStep(n);
      for (const wall of [100, 300, 700, 1500]) {
        host.run(wall, 16);
        const t = clockOf(viz);
        viz.pause();
        expect({ n, t, same: svgOf(container) === seekPicture(input, n, t) }).toEqual({ n, t, same: true });
        viz.resume();
      }
    }
    close();
  });
});

describe("review 3: what leaves, on the library's clock (3.8 What leaves, Without animation; section 11)", () => {
  const input = deep();

  it("a step with no actions after a step with a title, a callout and a pulse: they are gone 3 s later, as in seek", SLOW, () => {
    const { host, container, viz, close } = live(input, { step: 4 });
    host.run(2000);
    void viz.setStep(5);
    host.run(3000);
    const shown = shownTexts(container);
    const same = svgOf(container) === seekPicture(input, 5, 3000);
    close();
    expect(shown).not.toContain("End");
    expect(shown).not.toContain("Rows land here");
    expect(same).toBe(true);
  });

  it("the same after a jump without animation", SLOW, () => {
    const { host, container, viz, close } = live(input, { step: 0 });
    void viz.setStep(5, { animate: false });
    host.run(3000);
    const shown = shownTexts(container);
    close();
    expect(shown).not.toContain("End");
    expect(shown).not.toContain("Rows land here");
  });

  it("the same for the core: goTo(n, { animate: false }) on a mounted visual", SLOW, () => {
    const { template, steps, version: _version, ...data } = deep();
    const host = new FakeHost(1280, 720);
    const container = host.container();
    const mounted = mountWithHost(host, container, { template: template as string, data, steps: steps as unknown[] }, { theme: "light", fullLength: true });
    host.frame();
    mounted.goTo(4, { animate: false });
    host.run(2000);
    mounted.goTo(5, { animate: false });
    host.run(3000);
    const shown = shownTexts(container);
    mounted.destroy();
    host.window.close();
    expect(shown).not.toContain("End");
    expect(shown).not.toContain("Rows land here");
  });

  it("the same with reduced motion", SLOW, () => {
    const { host, container, viz, close } = live(input, { step: 4, motion: "reduced" });
    host.run(2000);
    void viz.setStep(5);
    host.run(3000);
    const shown = shownTexts(container);
    close();
    expect(shown).not.toContain("End");
  });
});
