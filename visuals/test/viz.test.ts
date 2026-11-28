import { describe, expect, it } from "vitest";
import { VizValidationError } from "../src/core/issues.js";
import { listSteps } from "../src/index.js";
import { createVizWithHost, type Viz } from "../src/runtime/viz.js";
import { seededRandom } from "./flow-fixtures.js";
import { baseScene, example, withStep } from "./helpers.js";
import { FakeHost, picture } from "./host.js";

function setup(input: unknown = example("flow-order-emails"), options: Parameters<typeof createVizWithHost>[3] = {}, size: [number, number] = [1280, 720]) {
  const host = new FakeHost(size[0], size[1]);
  const container = host.container();
  const viz = createVizWithHost(host, container, input, options);
  return { host, container, viz };
}

function svgOf(container: HTMLElement): Element {
  const svg = container.querySelector("svg");
  if (!svg) throw new Error("no svg");
  return svg;
}

async function flush(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
}

describe("creation", () => {
  it("throws VizValidationError with issues on invalid input", () => {
    const host = new FakeHost();
    const bad = baseScene();
    bad["template"] = "flw";
    let error: unknown;
    try {
      createVizWithHost(host, host.container(), bad);
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(VizValidationError);
    expect((error as VizValidationError).issues[0]?.path).toBe("template");
  });

  it("throws RangeError for a first step out of range, and accepts -1", () => {
    const host = new FakeHost();
    expect(() => createVizWithHost(host, host.container(), example("flow-two-databases"), { step: 5 })).toThrow(RangeError);
    expect(() => createVizWithHost(host, host.container(), example("flow-two-databases"), { step: -2 })).toThrow(RangeError);
    expect(() => createVizWithHost(host, host.container(), example("flow-two-databases"), { step: 1.5 })).toThrow(RangeError);
    expect(createVizWithHost(host, host.container(), example("flow-two-databases"), { step: -1 }).step).toBe(-1);
  });

  it("rejects an unknown theme or motion", () => {
    const host = new FakeHost();
    expect(() => createVizWithHost(host, host.container(), example("flow-two-databases"), { theme: "blue" as "light" })).toThrow(RangeError);
    expect(() => createVizWithHost(host, host.container(), example("flow-two-databases"), { motion: "fast" as "full" })).toThrow(RangeError);
  });

  it("returns at once and resolves ready after the first picture", async () => {
    const { host, viz, container } = setup();
    let ready = false;
    void viz.ready.then(() => (ready = true));
    await flush();
    expect(ready).toBe(false);
    host.frame();
    await flush();
    expect(ready).toBe(true);
    expect(container.querySelector(".rv-root")?.getAttribute("data-theme")).toBe("light");
  });

  it("starts at step 0 by default, unpaused, and lists every step", () => {
    const { viz } = setup();
    expect(viz.step).toBe(0);
    expect(viz.paused).toBe(false);
    expect(viz.steps.map((s) => s.minMs)).toEqual(listSteps(example("flow-order-emails")).map((s) => s.minMs));
  });

  it("declares its CSS variables on its own root only", () => {
    const { host, container } = setup();
    const root = container.querySelector(".rv-root");
    expect(root).not.toBeNull();
    expect(host.document.documentElement.getAttribute("style")).toBeNull();
    expect(container.querySelector("style")?.textContent).toContain(".rv-root[data-theme=\"dark\"]");
    expect(container.querySelector("style")?.textContent).not.toMatch(/(^|[\s,}])(html|body|:root)\s*[{,]/);
  });
});

describe("setStep", () => {
  it("fires step synchronously, not for the initial step", async () => {
    const { host, viz } = setup();
    const events: unknown[] = [];
    viz.on("step", (e) => events.push(e));
    host.frame();
    expect(events).toEqual([]);
    void viz.setStep(1);
    expect(viz.step).toBe(1);
    expect(events).toEqual([{ index: 1, sceneId: "order-emails", step: 1 }]);
  });

  it("an animated step resolves at the end of its run", async () => {
    const { host, viz } = setup();
    host.frame();
    let result: unknown = null;
    void viz.setStep(1).then((r) => (result = r));
    host.run(4900);
    await flush();
    expect(result).toBeNull();
    host.run(300);
    await flush();
    expect(result).toEqual({ completed: true });
  });

  it("a jump resolves on the next frame", async () => {
    const { host, viz } = setup();
    host.frame();
    let result: unknown = null;
    void viz.setStep(5).then((r) => (result = r));
    await flush();
    expect(result).toBeNull();
    host.frame();
    await flush();
    expect(result).toEqual({ completed: true });
  });

  it("a later setStep or seek resolves the earlier promise with completed false", async () => {
    const { host, viz } = setup();
    host.frame();
    const first = viz.setStep(1);
    const second = viz.setStep(2);
    expect(await first).toEqual({ completed: false });
    viz.seek(2, 10);
    expect(await second).toEqual({ completed: false });
  });

  it("setStep to the current step does nothing, resolves at once and leaves the clock alone", async () => {
    const { host, viz } = setup();
    const events: unknown[] = [];
    viz.on("step", (e) => events.push(e));
    host.frame();
    viz.pause();
    expect(await viz.setStep(0)).toEqual({ completed: true });
    expect(events).toEqual([]);
    expect(viz.paused).toBe(true);
  });

  it("does not cut short a running animation when asked for the same step", async () => {
    const { host, viz } = setup();
    host.frame();
    let result: unknown = null;
    void viz.setStep(1).then((r) => (result = r));
    host.run(500);
    await viz.setStep(1);
    host.run(4800);
    await flush();
    expect(result).toEqual({ completed: true });
  });

  it("throws RangeError out of range and changes nothing", () => {
    const { viz } = setup();
    expect(() => viz.setStep(8)).toThrow(RangeError);
    expect(() => viz.setStep(-2)).toThrow(RangeError);
    expect(() => viz.setStep(0.5)).toThrow(RangeError);
    expect(viz.step).toBe(0);
  });

  it("with a zero-size container updates the state, fires events and resolves at once", async () => {
    const { host, viz } = setup(example("flow-order-emails"), {}, [0, 0]);
    const events: unknown[] = [];
    viz.on("step", (e) => events.push(e));
    expect(await viz.setStep(3)).toEqual({ completed: true });
    expect(viz.step).toBe(3);
    expect(events).toHaveLength(1);
    expect(host.scheduled).toBe(0);
  });

  it("draws the current step without animation when the container gets a size", async () => {
    const { host, viz, container } = setup(example("flow-order-emails"), {}, [0, 0]);
    void viz.setStep(1);
    let ready = false;
    void viz.ready.then(() => (ready = true));
    host.resize(1000, 600);
    host.frame();
    await flush();
    expect(ready).toBe(true);
    const reference = setup(example("flow-order-emails"), { step: 1 }, [1000, 600]);
    reference.host.frame();
    reference.viz.pause();
    viz.pause();
    expect(picture(svgOf(container))).toBe(picture(svgOf(reference.container)));
  });
});

describe("next and prev", () => {
  it("next animates, prev jumps, and both do nothing at the ends", async () => {
    const { host, viz } = setup(example("flow-two-databases"), { step: -1 });
    host.frame();
    expect(await viz.prev()).toEqual({ completed: true });
    expect(viz.step).toBe(-1);
    void viz.next();
    expect(viz.step).toBe(0);
    void viz.setStep(4, { animate: false });
    viz.pause();
    expect(await viz.next()).toEqual({ completed: true });
    expect(viz.step).toBe(4);
    expect(viz.paused).toBe(true);
    let result: unknown = null;
    void viz.prev().then((r) => (result = r));
    expect(viz.step).toBe(3);
    expect(viz.paused).toBe(false);
    host.frame();
    await flush();
    expect(result).toEqual({ completed: true });
  });
});

describe("seek, pause, resume and rate", () => {
  it("seek stops the clock, draws at once and fires step on a change", () => {
    const { viz, container } = setup();
    const events: unknown[] = [];
    viz.on("step", (e) => events.push(e));
    viz.seek(3, 1000);
    expect(viz.paused).toBe(true);
    expect(viz.step).toBe(3);
    expect(events).toHaveLength(1);
    expect(container.querySelectorAll(".rv-packet").length).toBeGreaterThan(0);
  });

  it("seek throws RangeError on a bad step or time", () => {
    const { viz } = setup();
    expect(() => viz.seek(9, 0)).toThrow(RangeError);
    expect(() => viz.seek(1, -1)).toThrow(RangeError);
    expect(() => viz.seek(1, Number.NaN)).toThrow(RangeError);
    expect(() => viz.seek(1, Infinity)).toThrow(RangeError);
    expect(viz.step).toBe(0);
  });

  it("an animated step stays pending while paused", async () => {
    const { host, viz } = setup();
    host.frame();
    let result: unknown = null;
    void viz.setStep(1).then((r) => (result = r));
    host.run(1000);
    viz.pause();
    host.run(5000);
    await flush();
    expect(result).toBeNull();
    viz.resume();
    host.run(4200);
    await flush();
    expect(result).toEqual({ completed: true });
  });

  it("setRate speeds up the run and rejects values out of range", async () => {
    const { host, viz } = setup();
    host.frame();
    viz.setRate(2);
    let result: unknown = null;
    void viz.setStep(1).then((r) => (result = r));
    host.run(2600);
    await flush();
    expect(result).toEqual({ completed: true });
    for (const bad of [0, 0.05, 11, Number.NaN, -1, Infinity]) expect(() => viz.setRate(bad)).toThrow(RangeError);
    viz.setRate(0.1);
    viz.setRate(10);
  });

  it("resume after seek continues from that moment", () => {
    const { host, viz, container } = setup();
    viz.seek(1, 0);
    const before = picture(svgOf(container));
    viz.resume();
    host.frame();
    host.run(600);
    expect(picture(svgOf(container))).not.toBe(before);
  });
});

describe("retime", () => {
  it("moves an action and viz.steps shows it at once", () => {
    const { viz } = setup();
    viz.retime(3, { "packet:0": 1500 });
    const actions = viz.steps[3]?.actions ?? [];
    expect(actions.find((a) => a.id === "packet:0")?.start).toBe(1500);
    expect(listSteps(example("flow-order-emails"))[3]?.actions.find((a) => a.id === "packet:0")?.start).toBe(800);
    viz.retime(3, { "packet:0": null });
    expect(viz.steps[3]?.actions.find((a) => a.id === "packet:0")?.start).toBe(800);
  });

  it("rejects bad input and changes nothing", () => {
    const { viz } = setup();
    expect(() => viz.retime(3, { nope: 1 })).toThrow(RangeError);
    expect(() => viz.retime(3, { "packet:0": 10, nope: 1 })).toThrow(RangeError);
    expect(viz.steps[3]?.actions.find((a) => a.id === "packet:0")?.start).toBe(800);
    expect(() => viz.retime(3, { "packet:0": -1 })).toThrow(RangeError);
    expect(() => viz.retime(3, { "packet:0": Number.NaN })).toThrow(RangeError);
    expect(() => viz.retime(-1, {})).toThrow(RangeError);
    expect(() => viz.retime(8, {})).toThrow(RangeError);
  });

  it("changes minMs and the end of an animated step", async () => {
    const { host, viz } = setup();
    viz.retime(1, { "packet:0": 1000 });
    expect(viz.steps[1]?.minMs).toBe(6100);
    host.frame();
    let result: unknown = null;
    void viz.setStep(1).then((r) => (result = r));
    host.run(5800);
    await flush();
    expect(result).toBeNull();
    host.run(400);
    await flush();
    expect(result).toEqual({ completed: true });
  });

  it("takes effect on the current step at its next seek", () => {
    const { viz, container } = setup();
    viz.seek(1, 500);
    const before = picture(svgOf(container));
    viz.retime(1, { "packet:0": 3000 });
    viz.seek(1, 500);
    expect(picture(svgOf(container))).not.toBe(before);
  });
});

describe("themes, motion and events", () => {
  it("switches theme and follows the system in auto", () => {
    const { host, viz, container } = setup(example("flow-two-databases"), { theme: "auto" });
    const root = () => container.querySelector(".rv-root")?.getAttribute("data-theme");
    expect(root()).toBe("light");
    host.setMedia("(prefers-color-scheme: dark)", true);
    expect(root()).toBe("dark");
    viz.setTheme("light");
    expect(root()).toBe("light");
    expect(() => viz.setTheme("sepia" as "light")).toThrow(RangeError);
  });

  it("switches motion and follows the system in auto", () => {
    const { host, viz, container } = setup(example("flow-two-databases"), { motion: "auto" });
    const root = () => container.querySelector(".rv-root")?.getAttribute("data-motion");
    expect(root()).toBe("full");
    host.setMedia("(prefers-reduced-motion: reduce)", true);
    expect(root()).toBe("reduced");
    viz.setMotion("full");
    expect(root()).toBe("full");
    expect(() => viz.setMotion("slow" as "full")).toThrow(RangeError);
  });

  it("with reduced motion an animated step resolves at the end of its fades", async () => {
    const { host, viz } = setup(example("flow-order-emails"), { motion: "reduced" });
    host.frame();
    let result: unknown = null;
    void viz.setStep(1).then((r) => (result = r));
    host.run(240);
    await flush();
    expect(result).toEqual({ completed: true });
  });

  it("on rejects an unknown event, returns an unsubscribe and routes handler errors to error", () => {
    const { viz } = setup();
    expect(() => viz.on("click" as "step", () => undefined)).toThrow(RangeError);
    const seen: number[] = [];
    const off = viz.on("step", (e) => seen.push(e.index));
    void viz.setStep(1);
    off();
    void viz.setStep(2);
    expect(seen).toEqual([1]);
    const errors: Error[] = [];
    viz.on("error", (e) => errors.push(e));
    viz.on("step", () => {
      throw new Error("handler failed");
    });
    void viz.setStep(3);
    expect(viz.step).toBe(3);
    expect(errors.map((e) => e.message)).toEqual(["handler failed"]);
  });
});

describe("destroy", () => {
  it("removes everything, may be called twice, and other methods throw after it", async () => {
    const { host, viz, container } = setup();
    host.frame();
    const pending = viz.setStep(1);
    viz.destroy();
    viz.destroy();
    expect(container.children.length).toBe(0);
    expect(host.listening).toBe(0);
    expect(host.scheduled).toBe(0);
    expect(await pending).toEqual({ completed: false });
    expect(() => viz.setStep(2)).toThrow(/destroyed/);
    expect(() => viz.seek(2, 0)).toThrow(/destroyed/);
    expect(() => viz.pause()).toThrow(/destroyed/);
    expect(() => viz.on("step", () => undefined)).toThrow(/destroyed/);
  });
});

describe("a deck", () => {
  it("numbers steps through and names the scene in events", () => {
    const { viz } = setup(example("deck-catalog-cache"), { step: -1 });
    const events: unknown[] = [];
    viz.on("step", (e) => events.push(e));
    void viz.setStep(3);
    expect(events).toEqual([{ index: 3, sceneId: "cache-flow", step: 0 }]);
    expect(viz.steps[3]?.actions.map((a) => a.id)).toEqual(["scene", "packet:0", "set:cache"]);
  });

  it("cross-fades from the previous scene during the scene action", () => {
    const { viz, container } = setup(example("deck-catalog-cache"), { step: -1 });
    viz.seek(3, 400);
    const scenes = [...container.querySelectorAll(".rv-scene")];
    const visible = scenes.filter((el) => el.getAttribute("visibility") !== "hidden");
    expect(visible).toHaveLength(2);
    viz.seek(3, 900);
    expect([...container.querySelectorAll(".rv-scene")].filter((el) => el.getAttribute("visibility") !== "hidden")).toHaveLength(1);
  });
});

describe("the same picture whatever the route", () => {
  function settledPicture(input: unknown, route: number[], target: number): string {
    const { host, viz, container } = setup(input, { step: -1 });
    host.frame();
    for (const n of route) {
      void viz.setStep(n);
      host.run(100);
    }
    viz.seek(target, viz.steps[target]?.minMs ?? 0);
    return picture(svgOf(container));
  }

  for (const name of ["flow-order-emails", "flow-two-databases", "deck-catalog-cache"]) {
    it(`${name}: forward, backward and random jumps end in the same picture`, { timeout: 30000 }, () => {
      const input = example(name);
      const count = listSteps(input).length;
      const random = seededRandom(11);
      for (let target = 0; target < count; target++) {
        const fresh = settledPicture(input, [], target);
        const forward = settledPicture(input, Array.from({ length: target }, (_, i) => i), target);
        const backward = settledPicture(input, Array.from({ length: count - 1 - target }, (_, i) => count - 1 - i), target);
        const jumps = settledPicture(input, Array.from({ length: 6 }, () => Math.floor(random() * count)), target);
        expect(forward).toBe(fresh);
        expect(backward).toBe(fresh);
        expect(jumps).toBe(fresh);
      }
    });

    it(`${name}: scrubbing through a step draws what a direct seek draws`, { timeout: 30000 }, () => {
      const input = example(name);
      const steps = listSteps(input);
      const scrubbed = setup(input, { step: -1 });
      const direct = setup(input, { step: -1 });
      for (const step of steps) {
        for (let ms = 0; ms <= step.minMs + 2000; ms += 250) scrubbed.viz.seek(step.index, ms);
        for (const ms of [step.minMs + 2000, Math.round(step.minMs / 3)]) {
          scrubbed.viz.seek(step.index, ms);
          direct.viz.seek(step.index, ms);
          expect(picture(svgOf(scrubbed.container))).toBe(picture(svgOf(direct.container)));
        }
      }
    });
  }
});

describe("what the examples do not use, drawn", () => {
  it("draws a scene with a hidden group, parallel edges, patches and a path against the arrow", () => {
    const scene = baseScene();
    (scene["groups"] as Record<string, unknown>[])[0]!["hidden"] = true;
    (scene["edges"] as Record<string, unknown>[]).push({ id: "write-2", from: "api", to: "db", label: "UPDATE" });
    (scene["edges"] as Record<string, unknown>[])[1]!["id"] = "write";
    const input = withStep(
      { show: ["backend"], set: { db: { label: "Postgres 16", sublabel: "orders", status: "busy", badge: "slow" }, write: { status: "active" } }, send: [{ path: ["db", "api", "web"], tone: "response" }, { path: ["web", "api"], tone: "error", with: "previous" }] },
      1,
      scene,
    );
    const { viz, container } = setup(input as unknown, { step: -1 }) as { viz: Viz; container: HTMLElement };
    viz.seek(1, 900);
    expect(container.querySelectorAll(".rv-packet").length).toBe(2);
    viz.seek(1, 5000);
    expect(container.textContent).toContain("Postgres 16");
  });
});

describe("the camera on a composited layer (S6)", () => {
  const clockOf = (viz: Viz) => (viz as unknown as { clock(): number }).clock();
  type Move = { x: number; y: number; scale: number };
  const numbers = (text: string) => [...text.matchAll(/-?\d+(?:\.\d+)?(?:e-?\d+)?/g)].map((m) => Number(m[0]));
  const world = (container: HTMLElement): Move => {
    const [x = 0, y = 0, scale = 1] = numbers(container.querySelector(".rv-world")?.getAttribute("transform") ?? "");
    return { x, y, scale };
  };
  const layer = (container: HTMLElement) => container.querySelector("svg.rv-svg") as SVGSVGElement;
  const onScreen = (container: HTMLElement): Move => {
    const w = world(container);
    const text = layer(container).style.transform;
    if (!text) return w;
    const [dx = 0, dy = 0, r = 1] = numbers(text);
    return { x: r * w.x + dx, y: r * w.y + dy, scale: r * w.scale };
  };
  const sought = (step: number, ms: number): Move => {
    const { host, container, viz } = setup(example("flow-order-emails"), { step: 2, motion: "full" });
    host.frame();
    viz.seek(step, ms);
    const out = world(container);
    expect(layer(container).style.transform).toBe("");
    viz.destroy();
    host.window.close();
    return out;
  };

  it("moves the scene by the layer's transform while a move plays, and draws it at the real camera when the move ends", () => {
    const { host, container, viz } = setup(example("flow-order-emails"), { step: 2, motion: "full" });
    host.frame();
    const rest = world(container);
    void viz.setStep(3, { animate: true });
    host.run(16 * 20);
    expect(layer(container).style.transform).toMatch(/^translate\(/);
    expect(layer(container).style.willChange).toBe("transform");
    expect(world(container)).toEqual(rest);
    expect(container.querySelector(".rv-hud")?.getAttribute("transform")).toMatch(/^translate\(/);
    const expected = sought(3, clockOf(viz));
    const shown = onScreen(container);
    expect(shown.x).toBeCloseTo(expected.x, 0);
    expect(shown.y).toBeCloseTo(expected.y, 0);
    expect(shown.scale).toBeCloseTo(expected.scale, 3);
    host.run(1000);
    expect(layer(container).style.transform).toBe("");
    expect(layer(container).getAttribute("style")).toBeNull();
    expect(container.querySelector(".rv-hud")?.getAttribute("transform")).toBeNull();
    expect(world(container)).toEqual(sought(3, clockOf(viz)));
    viz.destroy();
    host.window.close();
  });

  it("draws a move paused half way at the real camera, as a seek to that moment does", () => {
    const { host, container, viz } = setup(example("flow-order-emails"), { step: 2, motion: "full" });
    host.frame();
    void viz.setStep(3, { animate: true });
    host.run(16 * 20);
    viz.pause();
    expect(layer(container).style.transform).toBe("");
    expect(world(container)).toEqual(sought(3, clockOf(viz)));
    viz.destroy();
    host.window.close();
  });
});
