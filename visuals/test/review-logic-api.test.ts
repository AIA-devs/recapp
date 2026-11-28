import { describe, expect, it } from "vitest";
import { createVizWithHost, type StepResult, type Viz, type VizOptions } from "../src/runtime/viz.js";
import { example } from "./helpers.js";
import { FakeHost, picture } from "./host.js";

function reviewDeck(): Record<string, unknown> {
  const scene = (id: string, title: string) => ({
    id,
    template: "flow",
    title,
    nodes: [
      { id: "a", kind: "service", label: "A" },
      { id: "b", kind: "database", label: "B" },
    ],
    edges: [{ from: "a", to: "b" }],
    steps: Array.from({ length: id === "main" ? 6 : 2 }, () => ({})),
  });
  return { version: 1, title: "Review deck", scenes: [scene("main", "Main"), scene("second", "Second")] };
}

function setup(input: unknown = example("flow-order-emails"), options: VizOptions = {}, size: [number, number] = [1280, 720]) {
  const host = new FakeHost(size[0], size[1]);
  const container = host.container();
  const viz = createVizWithHost(host, container, input, options);
  host.frame();
  return { host, container, viz };
}

function svg(container: HTMLElement): string {
  const element = container.querySelector("svg");
  if (!element) throw new Error("no svg");
  return picture(element);
}

async function flush(): Promise<void> {
  for (let i = 0; i < 5; i++) await Promise.resolve();
}

function track(promise: Promise<StepResult>): { result: StepResult | null } {
  const box: { result: StepResult | null } = { result: null };
  void promise.then((r) => (box.result = r));
  return box;
}

function freshAt(step: number, ms: number, options: VizOptions = {}): string {
  const { container, viz, host } = setup(example("flow-order-emails"), { step: -1, ...options });
  viz.seek(step, ms);
  const out = svg(container);
  viz.destroy();
  host.window.close();
  return out;
}

describe("review: setStep from inside a step handler", () => {
  it("every promise settles, the earlier one with completed false", { timeout: 30000 }, async () => {
    const { host, viz } = setup(example("flow-order-emails"), { step: 0 });
    let inner: { result: StepResult | null } | null = null;
    const off = viz.on("step", (event) => {
      if (event.index === 1) inner = track(viz.setStep(3));
    });
    const outer = track(viz.setStep(1));
    off();
    host.run(6000);
    await flush();
    expect(viz.step).toBe(3);
    expect(inner).not.toBeNull();
    expect(inner!.result).toEqual({ completed: true });
    expect(outer.result).toEqual({ completed: false });
  });

  it("a pause called from the step handler holds", () => {
    const { viz } = setup(example("flow-order-emails"), { step: 0 });
    viz.on("step", () => viz.pause());
    void viz.setStep(1);
    expect(viz.paused).toBe(true);
  });
});

describe("review: a container that loses its size", () => {
  it("does not leave an animated setStep pending", async () => {
    const { host, viz } = setup(example("flow-order-emails"), { step: 2 });
    const box = track(viz.setStep(3));
    host.run(200);
    host.resize(0, 0);
    host.run(10000);
    await flush();
    expect(box.result).not.toBeNull();
  });
});

describe("review: the picture on the library's clock is the picture of seek", () => {
  for (const rate of [0.5, 4]) {
    it(`at rate ${String(rate)}`, { timeout: 30000 }, async () => {
      const { host, viz, container } = setup(example("flow-order-emails"), { step: 2 });
      viz.setRate(rate);
      const box = track(viz.setStep(3));
      const frames = rate === 4 ? 51 : 101;
      host.run(16 * frames);
      const t = 16 * (frames - 1) * rate;
      expect(svg(container)).toBe(freshAt(3, t));
      const end = Math.ceil(7100 / (16 * rate)) + 1;
      host.run(16 * (end - frames - 1));
      await flush();
      expect(box.result).toBeNull();
      host.run(16 * 2);
      await flush();
      expect(box.result).toEqual({ completed: true });
    });
  }

  it("paused and resumed", { timeout: 30000 }, () => {
    const { host, viz, container } = setup(example("flow-order-emails"), { step: 2 });
    void viz.setStep(3);
    host.run(16 * 41);
    viz.pause();
    host.run(16 * 30);
    expect(svg(container)).toBe(freshAt(3, 640));
    viz.resume();
    host.run(16 * 21);
    expect(svg(container)).toBe(freshAt(3, 960));
  });

  it("after setStep then seek, and after scrubbing back and forth", { timeout: 30000 }, () => {
    const { host, viz, container } = setup(example("flow-order-emails"), { step: 2 });
    void viz.setStep(3);
    host.run(500);
    viz.seek(3, 2000);
    expect(svg(container)).toBe(freshAt(3, 2000));
    for (const ms of [9000, 0, 4400, 100, 7100]) viz.seek(3, ms);
    expect(svg(container)).toBe(freshAt(3, 7100));
  });
});

describe("review: switching motion keeps a settled step settled", () => {
  it("a step drawn without animation in reduced motion does not replay when motion becomes full", { timeout: 30000 }, () => {
    const { host, viz, container } = setup(example("flow-order-emails"), { step: 0, motion: "reduced" });
    void viz.setStep(3, { animate: false });
    host.run(100);
    viz.setMotion("full");
    host.run(50);
    viz.pause();
    const settled = setup(example("flow-order-emails"), { step: 0, motion: "full" });
    void settled.viz.setStep(3, { animate: false });
    settled.host.run(150);
    settled.viz.pause();
    expect(svg(container)).toBe(svg(settled.container));
  });
});

describe("review: argument checks change nothing", () => {
  it("seek with a bad time throws RangeError and keeps the step and the clock", () => {
    const { viz } = setup();
    for (const bad of [Number.NaN, Number.POSITIVE_INFINITY, -1, "5" as unknown as number]) {
      expect(() => viz.seek(2, bad)).toThrow(RangeError);
      expect(viz.step).toBe(0);
      expect(viz.paused).toBe(false);
    }
    expect(() => viz.seek(1.5, 0)).toThrow(RangeError);
    expect(() => viz.seek(8, 0)).toThrow(RangeError);
  });

  it("setRate accepts 0.1 and 10 and rejects what is outside", () => {
    const { viz } = setup();
    expect(() => viz.setRate(0.1)).not.toThrow();
    expect(() => viz.setRate(10)).not.toThrow();
    for (const bad of [0.0999, 10.0001, 0, -1, Number.NaN, Number.POSITIVE_INFINITY, "2" as unknown as number]) expect(() => viz.setRate(bad)).toThrow(RangeError);
  });

  it("retime rejects a call with one bad entry as a whole", () => {
    const { viz } = setup();
    const before = JSON.stringify(viz.steps[3]);
    expect(() => viz.retime(3, { "packet:0": 100, "packet:9": 5 })).toThrow(RangeError);
    expect(() => viz.retime(3, { "packet:0": 100, "packet:1": -1 })).toThrow(RangeError);
    expect(() => viz.retime(3, { "packet:0": Number.NaN })).toThrow(RangeError);
    expect(() => viz.retime(-1, {})).toThrow(RangeError);
    expect(() => viz.retime(8, {})).toThrow(RangeError);
    expect(() => viz.retime(1.5, {})).toThrow(RangeError);
    expect(() => viz.retime(3, null as unknown as Record<string, number>)).toThrow(RangeError);
    expect(JSON.stringify(viz.steps[3])).toBe(before);
    viz.retime(3, { "packet:0": 100 });
    expect(viz.steps[3]?.actions.find((a) => a.id === "packet:0")?.start).toBe(100);
    viz.retime(3, { "packet:0": null });
    expect(JSON.stringify(viz.steps[3])).toBe(before);
  });

  it("setTheme, setMotion and on reject what they do not know", () => {
    const { viz } = setup();
    expect(() => viz.setTheme("blue" as "light")).toThrow(RangeError);
    expect(() => viz.setMotion("fast" as "full")).toThrow(RangeError);
    expect(() => viz.on("click" as "step", () => undefined)).toThrow(RangeError);
  });
});

describe("review: next, prev and the ends", () => {
  it("at the ends they do nothing, fire nothing and leave a stopped clock stopped", async () => {
    const { viz } = setup(example("flow-order-emails"), { step: 7 });
    const events: number[] = [];
    viz.on("step", (e) => events.push(e.index));
    viz.pause();
    expect(await viz.next()).toEqual({ completed: true });
    expect(viz.paused).toBe(true);
    void viz.setStep(-1);
    viz.pause();
    expect(await viz.prev()).toEqual({ completed: true });
    expect(viz.paused).toBe(true);
    expect(events).toEqual([-1]);
  });
});

describe("review: a deck", () => {
  it("names the scene of every step in the step event, step -1 included", () => {
    const { viz } = setup(reviewDeck(), { step: 0 });
    const events: unknown[] = [];
    viz.on("step", (e) => events.push(e));
    void viz.setStep(6);
    void viz.setStep(-1);
    expect(events).toEqual([
      { index: 6, sceneId: "second", step: 0 },
      { index: -1, sceneId: "main", step: -1 },
    ]);
  });
});

describe("review: destroy", () => {
  it("leaves no frame, listener, element or style, settles what is pending, and every method throws after it", async () => {
    const { host, viz, container } = setup(example("flow-order-emails"), { step: 2, theme: "auto", motion: "auto" });
    const pending = track(viz.setStep(3));
    host.run(100);
    viz.destroy();
    viz.destroy();
    await flush();
    expect(pending.result).toEqual({ completed: false });
    expect(host.scheduled).toBe(0);
    expect(host.listening).toBe(0);
    expect(container.children.length).toBe(0);
    expect(host.document.querySelectorAll("style").length).toBe(0);
    const calls: (() => unknown)[] = [
      () => viz.setStep(1),
      () => viz.next(),
      () => viz.prev(),
      () => viz.seek(1, 0),
      () => viz.pause(),
      () => viz.resume(),
      () => viz.setRate(1),
      () => viz.retime(1, {}),
      () => viz.setTheme("dark"),
      () => viz.setMotion("full"),
      () => viz.on("step", () => undefined),
    ];
    for (const call of calls) expect(call).toThrow();
    expect(() => host.run(100)).not.toThrow();
  });

  it("an unsubscribe called after destroy does not throw", () => {
    const { viz } = setup();
    const off = viz.on("step", () => undefined);
    viz.destroy();
    expect(() => off()).not.toThrow();
  });
});

describe("review: setStep defaults", () => {
  it("animates only the next step, never step -1, and a jump with animate plays from the state before it", async () => {
    const { host, viz, container } = setup(example("flow-order-emails"), { step: 0 });
    const jump = track(viz.setStep(3));
    host.frame();
    await flush();
    expect(jump.result).toEqual({ completed: true });
    const back = track(viz.setStep(-1, { animate: true }));
    host.frame();
    await flush();
    expect(back.result).toEqual({ completed: true });
    void viz.setStep(5, { animate: true });
    host.run(16 * 7);
    viz.pause();
    expect(svg(container)).toBe(freshAt(5, 96));
  });

  it("an animated step on a zero-size container resolves at once and draws its end when the size comes", async () => {
    const { host, viz, container } = setup(example("flow-order-emails"), { step: 2 }, [0, 0]);
    const box = track(viz.setStep(3));
    await flush();
    expect(box.result).toEqual({ completed: true });
    host.resize(1280, 720);
    host.frame();
    viz.pause();
    const expected = (() => {
      const { container: c, viz: v, host: h } = setup(example("flow-order-emails"), { step: 3 });
      v.pause();
      const out = svg(c);
      v.destroy();
      h.window.close();
      return out;
    })();
    expect(svg(container)).toBe(expected);
  });

  it("is the same Viz type the index exports", () => {
    const { viz } = setup();
    const typed: Viz = viz;
    expect(typed.step).toBe(0);
  });
});
