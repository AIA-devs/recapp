import { describe, expect, it } from "vitest";
import { PICTURE } from "../src/core/picture.js";
import { schedule } from "../src/core/timeline.js";
import type { Rect } from "../src/core/template.js";
import { overlapArea } from "../src/layout/geometry.js";
import { TEXT } from "../src/render/fonts.js";
import { titleInset } from "../src/render/hud-layout.js";
import { estimateMeasure } from "../src/render/measure.js";
import { createVizWithHost } from "../src/runtime/viz.js";
import { boundMeasure } from "../src/templates/sequence/bound.js";
import { estimateSequenceSize } from "../src/templates/sequence/budget.js";
import { computeSequenceLayout, layoutAspect, MESSAGE, REFERENCE_ASPECT, type SequenceLayout } from "../src/templates/sequence/layout.js";
import type { SequenceScene } from "../src/templates/sequence/types.js";
import { FakeHost } from "./host.js";
import type { Json } from "./helpers.js";
import { loginScene, seqScene, seqWith, sequenceEngine, sequenceFixture, sequenceFixtureNames } from "./sequence-fixtures.js";

const ALL: [string, () => Json][] = [["sequence-login", loginScene], ...sequenceFixtureNames().map((name): [string, () => Json] => [name, () => sequenceFixture(name)])];
const WITHIN_BUDGET = ALL.filter(([name]) => name !== "hard-10x40");
const SIZES: [number, number][] = [
  [1280, 720],
  [640, 720],
  [390, 700],
];

function frameAt(input: Json, step: number, t: number, motion: "full" | "reduced" = "full") {
  const engine = sequenceEngine(input);
  const timeline = schedule(engine.seeds(step), { motion, kinds: engine.kinds });
  return { engine, timeline, frame: engine.frame(step, t, timeline, motion) };
}

function worldScale(container: HTMLElement): number {
  const transform = container.querySelector(".rv-world")?.getAttribute("transform") ?? "";
  const match = /scale\(([\d.]+)\)/.exec(transform);
  return match ? Number(match[1]) : 1;
}

function mount(input: unknown, width = 1280, height = 720, step = -1) {
  const host = new FakeHost(width, height);
  const container = host.container();
  const viz = createVizWithHost(host, container, input, { step, motion: "full" });
  host.frame();
  return { host, container, viz };
}

describe("the frame of a step (3.8)", () => {
  const scene = seqWith([{ at: "ask" }, { at: "rows" }, { at: "ask" }]);

  it("a message is drawn in during its action: not drawn before, drawn whole after", () => {
    const { frame: before } = frameAt(scene, 1, 0);
    expect(before.objects.get("read")?.visible).toBe(0);
    expect(before.drawing.has("rows")).toBe(false);
    const { frame: mid } = frameAt(scene, 1, 250);
    expect(mid.objects.get("read")).toMatchObject({ visible: 1, entering: "appear" });
    expect(mid.drawing.get("read")).toBeCloseTo(0.5, 5);
    expect(mid.objects.get("rows")?.visible).toBe(0);
    const { frame: later } = frameAt(scene, 1, 600);
    expect(later.objects.get("read")).toMatchObject({ visible: 1, entering: null });
    expect(later.drawing.has("read")).toBe(false);
    expect(later.drawing.get("rows")).toBeGreaterThan(0);
    expect(later.drawing.get("rows")).toBeLessThan(0.1);
    const { frame: end } = frameAt(scene, 1, 1000);
    expect(end.objects.get("rows")?.visible).toBe(1);
    expect(end.drawing.size).toBe(0);
  });

  it("the drawing follows the curve of 3.8", () => {
    const { frame } = frameAt(scene, 1, 100);
    expect(frame.drawing.get("read")).toBeLessThan(0.2);
    expect(frame.drawing.get("read")).toBeGreaterThan(0);
  });

  it("with reduced motion a message fades in over 200 ms at T0 and is not drawn in", () => {
    const { frame } = frameAt(scene, 1, 100, "reduced");
    expect(frame.objects.get("read")?.visible).toBeCloseTo(0.5, 5);
    expect(frame.objects.get("rows")?.visible).toBeCloseTo(0.5, 5);
    expect(frame.drawing.size).toBe(0);
  });

  it("messages behind a cursor that moves back vanish at 0", () => {
    const { frame } = frameAt(scene, 2, 0);
    expect(frame.objects.get("read")?.visible).toBe(0);
    expect(frame.objects.get("rows")?.visible).toBe(0);
    expect(frame.objects.get("ask")?.visible).toBe(1);
  });

  it("a set on a message turns during its action", () => {
    const input = seqWith([{ at: "end" }, { set: { read: { status: "error" } } }]);
    const { frame } = frameAt(input, 1, 400);
    expect(frame.objects.get("read")?.status).toEqual({ from: "idle", to: "error", p: 0.5 });
  });

  it("a mark on a message turns during its mark action", () => {
    const input = seqWith([{ at: "end" }, { mark: { read: "added" } }]);
    expect(frameAt(input, 1, 400).frame.objects.get("read")?.mark).toEqual({ from: null, to: "added", p: 0.5 });
    expect(frameAt(input, 1, 800).frame.objects.get("read")?.mark).toEqual({ from: null, to: "added", p: 1 });
  });

  it("loops run while a drawn participant is busy or a pulse is on, with full motion only", () => {
    expect(frameAt(seqWith([{ set: { api: { status: "busy" } } }]), 0, 0).frame.loops).toBe(true);
    expect(frameAt(seqWith([{ set: { api: { status: "busy" } } }]), 0, 0, "reduced").frame.loops).toBe(false);
    expect(frameAt(seqWith([{ set: { spare: { status: "busy" } } }]), 0, 0).frame.loops).toBe(false);
    expect(frameAt(seqWith([{ pulse: ["api"] }]), 0, 0).frame.loops).toBe(true);
    expect(frameAt(seqWith([{ at: "end" }]), 0, 0).frame.loops).toBe(false);
  });

  it("what leaves: the title, callouts and pulse rings of the step before fade over 300 ms", () => {
    const engine = sequenceEngine(seqWith([{ at: "end", title: "T", pulse: ["read"], callout: [{ at: "api", text: "Hi." }] }, {}]));
    const leaving = engine.leaving(0, 150, "full");
    expect(leaving.common.titles[0]?.opacity).toBeCloseTo(0.5, 5);
    expect(leaving.common.callouts[0]?.opacity).toBeCloseTo(0.5, 5);
    expect(leaving.objects.get("read")?.pulses[0]?.opacity).toBeCloseTo(0.5, 5);
  });
});

describe("mark on a message, as drawn (section 13, edges and messages)", () => {
  const lineClasses = (container: HTMLElement, id: string) =>
    [...container.querySelectorAll(`.rv-msg[data-id="${id}"] .rv-edge-line`)].filter((el) => el.getAttribute("visibility") !== "hidden").map((el) => el.getAttribute("class"));

  it("added and changed colour the line in the accent, removed strikes the label, none clears", () => {
    const input = seqWith([{ at: "end" }, { mark: { read: "added", rows: "changed", answer: "removed" } }, { mark: { read: "none" } }]);
    const { container, viz, host } = mount(input, 1280, 720, 0);
    expect(lineClasses(container, "read")).toEqual(["rv-edge-line rv-s-sync"]);
    viz.setStep(1, { animate: false });
    host.frame();
    expect(lineClasses(container, "read")).toEqual(["rv-edge-line rv-s-sync rv-m-added"]);
    expect(lineClasses(container, "rows")).toEqual(["rv-edge-line rv-s-reply rv-m-changed"]);
    expect(lineClasses(container, "answer")).toEqual(["rv-edge-line rv-s-reply rv-m-removed"]);
    const strikes = [...container.querySelectorAll('.rv-msg[data-id="answer"] .rv-strike')].filter((el) => el.getAttribute("visibility") !== "hidden");
    expect(strikes.length).toBeGreaterThan(0);
    const glyphs = [...container.querySelectorAll('.rv-msg[data-id="rows"] .rv-markglyph-changed')].filter((el) => el.getAttribute("visibility") !== "hidden");
    expect(glyphs).toHaveLength(1);
    viz.setStep(2, { animate: false });
    host.frame();
    expect(lineClasses(container, "read")).toEqual(["rv-edge-line rv-s-sync"]);
    viz.destroy();
  });

  it("a change in the definition is drawn from step -1 on, even before the cursor reaches the message", () => {
    const engine = sequenceEngine(loginScene());
    expect(engine.state(-1).objects.get("save")?.mark).toBe("added");
    const { container, viz, host } = mount(loginScene(), 1280, 720, 1);
    host.frame();
    expect(lineClasses(container, "save")).toEqual(["rv-edge-line rv-s-sync rv-m-added"]);
    expect(lineClasses(container, "pair")).toEqual(["rv-edge-line rv-s-reply rv-m-changed"]);
    viz.destroy();
  });
});

describe("the look of messages (section 13)", () => {
  it("sync is solid with a filled head, async dashed with an open head, reply dotted", () => {
    const { container, viz } = mount(seqWith([{ at: "end" }]), 1280, 720, 0);
    const arrows = (id: string) => [...container.querySelectorAll(`.rv-msg[data-id="${id}"] .rv-arrow`)].map((el) => el.getAttribute("d") ?? "");
    expect(container.querySelector('.rv-msg[data-id="ask"]')?.getAttribute("class")).toContain("rv-msg-sync");
    expect(arrows("ask").every((d) => d.endsWith("Z"))).toBe(true);
    expect(container.querySelector('.rv-msg[data-id="think"]')?.getAttribute("class")).toContain("rv-msg-async");
    expect(arrows("think").every((d) => !d.includes("Z") && (d.match(/M/g) ?? []).length === 2)).toBe(true);
    expect(container.querySelector('.rv-msg[data-id="rows"] .rv-edge-line')?.getAttribute("class")).toContain("rv-s-reply");
    viz.destroy();
  });

  it("a message that crosses other lifelines has its label and its status glyph in one gap it crosses, never on a lifeline it does not join", () => {
    for (const input of [loginScene(), sequenceFixture("limits-6x14"), sequenceFixture("combos"), sequenceFixture("long-text")]) {
      const engine = sequenceEngine(input);
      const layout = computeSequenceLayout(engine.model, estimateMeasure, REFERENCE_ASPECT);
      const xs = [...layout.heads.values()].map((head) => head.x).sort((a, b) => a - b);
      const pad = layout.style === "narrow" ? MESSAGE.narrowPad : MESSAGE.pad;
      for (const placed of layout.messages.values()) {
        if (placed.self || placed.gap === null) continue;
        const left = xs[placed.gap] ?? 0;
        const right = xs[placed.gap + 1] ?? 0;
        expect(left).toBeGreaterThanOrEqual(Math.min(placed.from, placed.to) - 0.01);
        expect(right).toBeLessThanOrEqual(Math.max(placed.from, placed.to) + 0.01);
        expect(placed.route.mid.x).toBeCloseTo((left + right) / 2, 6);
        for (const rect of [placed.route.label, placed.route.labelAside]) {
          if (!rect) continue;
          expect(rect.x, placed.id).toBeGreaterThanOrEqual(left + pad - 0.01);
          expect(rect.x + rect.width, placed.id).toBeLessThanOrEqual(right - pad + 0.01);
        }
      }
    }
  });

  it("a crossing message takes the gap next to its sender unless another gap it crosses is already wider", () => {
    const scene = seqWith([{ at: "end" }]);
    (scene["messages"] as Json[]).push({ id: "far", from: "web", to: "db", label: "x" }, { id: "back", from: "db", to: "web", label: "y" });
    const engine = sequenceEngine(scene);
    const layout = computeSequenceLayout(engine.model, estimateMeasure, REFERENCE_ASPECT);
    const gapWidth = (gap: number) => {
      const xs = [...layout.heads.values()].map((head) => head.x).sort((a, b) => a - b);
      return (xs[gap + 1] ?? 0) - (xs[gap] ?? 0);
    };
    const far = layout.messages.get("far");
    const back = layout.messages.get("back");
    const widest = gapWidth(0) >= gapWidth(1) ? 0 : 1;
    if (Math.abs(gapWidth(0) - gapWidth(1)) < 0.01) {
      expect(far?.gap).toBe(0);
      expect(back?.gap).toBe(1);
    } else {
      expect(far?.gap).toBe(widest);
      expect(back?.gap).toBe(widest);
    }
  });

  it("a call to itself is a loop on the lifeline with its label to the right", () => {
    const engine = sequenceEngine(seqWith([{ at: "end" }]));
    const layout = computeSequenceLayout(engine.model, estimateMeasure, REFERENCE_ASPECT);
    const think = layout.messages.get("think");
    const api = layout.heads.get("api");
    if (!think || !api) throw new Error("missing");
    expect(think.self).toBe(true);
    expect(think.route.start.x).toBe(api.x);
    expect(think.route.end.x).toBe(api.x);
    expect(think.route.end.y - think.route.start.y).toBe(MESSAGE.loopHeight);
    expect(think.route.label?.x).toBeGreaterThan(api.x + MESSAGE.loopWidth);
  });
});

function layoutProblems(layout: SequenceLayout): string[] {
  const problems: string[] = [];
  const heads = [...layout.heads.entries()];
  const messages = [...layout.messages.values()];
  const pad = layout.style === "narrow" ? MESSAGE.narrowPad : MESSAGE.pad;
  const labelRects = (m: (typeof messages)[number]): Rect[] => [m.route.label, m.route.labelAside].filter((r): r is Rect => r !== null);
  for (let i = 0; i < heads.length; i++) {
    for (let j = i + 1; j < heads.length; j++) {
      const a = heads[i];
      const b = heads[j];
      if (a && b && overlapArea(a[1].rect, b[1].rect) > 0) problems.push(`heads ${a[0]} and ${b[0]} overlap`);
    }
  }
  for (const m of messages) {
    for (const rect of labelRects(m)) {
      for (const [id, head] of heads) if (overlapArea(rect, head.rect) > 0) problems.push(`label of ${m.id} overlaps head ${id}`);
      if (rect.x < layout.top.x || rect.x + rect.width > layout.top.x + layout.top.width || rect.y + rect.height > layout.top.y + layout.top.height) problems.push(`label of ${m.id} is outside the picture`);
      for (const other of messages) {
        if (other === m) continue;
        for (const o of labelRects(other)) if (overlapArea(rect, o) > 0) problems.push(`labels of ${m.id} and ${other.id} overlap`);
        if (!other.self && rect.y < other.y && rect.y + rect.height > other.y && rect.x < Math.max(other.from, other.to) && rect.x + rect.width > Math.min(other.from, other.to)) problems.push(`label of ${m.id} crosses the line of ${other.id}`);
      }
    }
    const lo = Math.min(m.from, m.to);
    const hi = Math.max(m.from, m.to);
    const label = m.route.label;
    if (!label) continue;
    if (m.self) {
      const next = [...layout.heads.values()].map((h) => h.x).filter((x) => x > m.from).sort((a, b) => a - b)[0];
      if (next !== undefined && label.x + label.width + m.label.statusRoom > next) problems.push(`label of ${m.id} reaches the next lifeline`);
    } else if (label.x < lo + pad - 0.01 || label.x + label.width > hi - pad + 0.01) problems.push(`label of ${m.id} is not between its lifelines`);
  }
  return problems;
}

describe("section 13: text is never cut and never overlaps", () => {
  it.each(ALL)("%s, at every container shape of the review", (_name, load) => {
    const engine = sequenceEngine(load());
    for (const [width, height] of SIZES) {
      const layout = computeSequenceLayout(engine.model, estimateMeasure, layoutAspect(width / height));
      expect(layoutProblems(layout), `${String(width)}x${String(height)}`).toEqual([]);
    }
  });

  it.each(ALL.filter(([name]) => name !== "hard-10x40"))("%s: callouts lie wholly inside the picture at every size of the review", { timeout: 60000 }, (_name, load) => {
    for (const [width, height] of SIZES) {
      const { container, viz } = mount(load(), width, height);
      for (let n = 0; n < viz.steps.length; n++) {
        viz.seek(n, viz.steps[n]?.minMs ?? 0);
        for (const box of container.querySelectorAll(".rv-note-box")) {
          if (box.closest('[visibility="hidden"]')) continue;
          const x = Number(box.getAttribute("x"));
          const y = Number(box.getAttribute("y"));
          expect(x, `${String(width)}x${String(height)} step ${String(n)}`).toBeGreaterThanOrEqual(0);
          expect(y).toBeGreaterThanOrEqual(0);
          expect(x + Number(box.getAttribute("width"))).toBeLessThanOrEqual(width);
          expect(y + Number(box.getAttribute("height"))).toBeLessThanOrEqual(height);
        }
      }
      viz.destroy();
    }
  });

  it("a participant label wraps to at most two lines, widening the box instead", () => {
    const scene = seqScene();
    (scene["participants"] as Json[])[0] = { id: "web", kind: "client", label: "A browser tab that holds the single page app" };
    const engine = sequenceEngine(scene);
    const layout = computeSequenceLayout(engine.model, estimateMeasure, REFERENCE_ASPECT);
    const head = layout.heads.get("web");
    expect(head?.box.height).toBeLessThanOrEqual(2 * TEXT.label.line + 2 * 9 + 2);
  });
});

describe("section 13 and 3.9: readable at a glance, and the estimate agrees with what is drawn", () => {
  it.each(WITHIN_BUDGET)("%s: at \"all\" in 1280 by 720 every label is at 11 px or more, sublabels and badges at 10", { timeout: 30000 }, (_name, load) => {
    const input = load();
    const { container, viz } = mount(input);
    const scale = worldScale(container);
    expect(TEXT.label.size * scale).toBeGreaterThanOrEqual(PICTURE.minText);
    expect(TEXT.edgeLabel.size * scale).toBeGreaterThanOrEqual(PICTURE.minText);
    expect(TEXT.badge.size * scale).toBeGreaterThanOrEqual(PICTURE.minSmallText);
    viz.destroy();
  });

  it.each(ALL)("%s: the drawn zoom at \"all\" is the one its layout predicts, and the estimate is a safe bound of it", { timeout: 30000 }, (_name, load) => {
    const input = load();
    const engine = sequenceEngine(input);
    const scene = engine.scene as SequenceScene;
    const layout = computeSequenceLayout(engine.model, estimateMeasure, REFERENCE_ASPECT);
    const top = titleInset(scene.steps.flatMap((s) => (s.title !== undefined ? [s.title] : [])), PICTURE.width, estimateMeasure);
    const predicted = Math.min((PICTURE.width - 2 * PICTURE.pad) / layout.top.width, (PICTURE.height - 2 * PICTURE.pad - top) / layout.top.height, PICTURE.maxScale);
    const { container, viz } = mount(input);
    expect(worldScale(container)).toBeCloseTo(predicted, 3);
    const estimate = estimateSequenceSize(scene);
    if (estimate.width <= 110 && estimate.height <= 60) expect(TEXT.label.size * predicted).toBeGreaterThanOrEqual(PICTURE.minText - 1e-9);
    viz.destroy();
  });

  it("the bounding measure of the estimate is never narrower than the measure of the tests or the shared estimate", () => {
    const texts = ["MW MW MW", "Payment provider", "POST /orders?id=42 {}", "ijl ,.'", "@%&#", "Ωμ ü"];
    for (const text of texts) {
      for (const font of [TEXT.label, TEXT.edgeLabel, TEXT.badge]) expect(boundMeasure.width(text, font), text).toBeGreaterThanOrEqual(estimateMeasure.width(text, font) * 0.98);
    }
  });

  it("the constants of the estimate: a label size is 1280/110 px at the zoom that draws a 13 px label at 11 px, with the padding of the runtime", () => {
    const engine = sequenceEngine(loginScene());
    const layout = computeSequenceLayout(engine.model, boundMeasure, REFERENCE_ASPECT);
    const estimate = estimateSequenceSize(engine.scene as SequenceScene);
    const zoom = PICTURE.minText / TEXT.label.size;
    expect(estimate.width).toBeCloseTo(((layout.top.width * zoom + 2 * PICTURE.pad) / PICTURE.width) * 110, 6);
    expect(estimate.height).toBeCloseTo(((layout.top.height * zoom + 2 * PICTURE.pad) / PICTURE.height) * 60, 6);
  });

  it("a camera on a few messages zooms in to them", { timeout: 30000 }, () => {
    const input = sequenceFixture("hard-10x40");
    const { container, viz, host } = mount(input);
    const all = worldScale(container);
    viz.setStep(1, { animate: false });
    host.frame();
    expect(worldScale(container)).toBeGreaterThan(2 * all);
    expect(TEXT.edgeLabel.size * worldScale(container)).toBeGreaterThanOrEqual(PICTURE.minText);
    viz.destroy();
  });
});

describe("the layout follows the shape of the container (3.7)", () => {
  it("a new shape bucket gives a new layout; a small resize does not", () => {
    const engine = sequenceEngine(loginScene());
    const wide = computeSequenceLayout(engine.model, estimateMeasure, layoutAspect(1280 / 720));
    const narrow = computeSequenceLayout(engine.model, estimateMeasure, layoutAspect(390 / 700));
    expect(layoutAspect(1280 / 720)).toBe(layoutAspect(1250 / 720));
    expect(narrow.top.width).toBeLessThan(wide.top.width);
    expect(narrow.style).not.toBe("normal");
    expect(wide.style).toBe("normal");
  });

  it("the runtime makes the narrow layout when the container becomes narrow, and draws without errors", () => {
    const { container, viz, host } = mount(loginScene(), 1280, 720, 4);
    const wide = worldScale(container);
    host.resize(390, 700);
    host.frame();
    expect(worldScale(container)).toBeLessThan(wide);
    expect(container.querySelectorAll(".rv-participant").length).toBe(4);
    viz.destroy();
  });

  it("the same scene always gives the same layout", () => {
    const a = computeSequenceLayout(sequenceEngine(loginScene()).model, estimateMeasure, REFERENCE_ASPECT);
    const b = computeSequenceLayout(sequenceEngine(loginScene()).model, estimateMeasure, REFERENCE_ASPECT);
    expect(JSON.stringify([...a.messages.values()])).toBe(JSON.stringify([...b.messages.values()]));
  });
});
