import { describe, expect, it } from "vitest";
import { createVizWithHost, type Viz } from "../src/runtime/viz.js";
import { xAt } from "../src/templates/timeline/layout.js";
import type { TimelineView } from "../src/templates/timeline/view.js";
import { example, type Json } from "./helpers.js";
import { FakeHost } from "./host.js";
import { withSteps } from "./timeline-fixtures.js";

interface Drawn {
  viz: Viz;
  root: HTMLElement;
  view: TimelineView;
}

function draw(scene: Json, step: number, ms?: number, motion: "full" | "reduced" = "full"): Drawn {
  const host = new FakeHost();
  const root = host.container();
  const viz = createVizWithHost(host, root, scene, { step: -1, motion });
  host.frame();
  if (ms === undefined) void viz.setStep(step, { animate: false });
  else viz.seek(step, ms);
  host.frame();
  const view = (viz as unknown as { views: Map<number, { view: TimelineView }> }).views.get(0)?.view;
  if (!view) throw new Error("no view");
  return { viz, root, view };
}

function shown(el: Element | null): boolean {
  for (let node: Element | null = el; node; node = node.parentElement) {
    if (node.getAttribute("visibility") === "hidden" || node.getAttribute("opacity") === "0") return false;
  }
  return el !== null;
}

function opacity(el: Element | null): number {
  let value = 1;
  for (let node: Element | null = el; node; node = node.parentElement) value *= Number(node.getAttribute("opacity") ?? "1");
  return value;
}

function span(root: Element, id: string): Element {
  const el = root.querySelector(`.rv-tl-span[data-id="${id}"]`);
  if (!el) throw new Error(id);
  return el;
}

describe("the picture of a timeline", () => {
  it("the now line's tab shows the moving time, and the line never dims", () => {
    const moving = draw(example("timeline-parallel-requests"), 2, 600);
    expect([...moving.root.querySelectorAll(".rv-tl-tab-text")].filter(shown).map((el) => el.textContent)).toEqual(["660 ms"]);
    const focused = draw(example("timeline-parallel-requests"), 1);
    const line = focused.root.querySelector(".rv-tl-now");
    expect(shown(line)).toBe(true);
    expect(opacity(line)).toBe(1);
    expect(opacity(span(focused.root, "me-call"))).toBeLessThan(1);
    moving.viz.destroy();
    focused.viz.destroy();
  });

  it("the part of a bar after the now line has the faint fill; a done bar has none", () => {
    const { root, view, viz } = draw(example("timeline-parallel-requests"), 1);
    const pending = (id: string) => [...span(root, id).querySelectorAll("rect.rv-tl-faint")].filter(shown);
    expect(pending("orders-call")).toHaveLength(0);
    const stats = pending("stats-call");
    expect(stats).toHaveLength(1);
    expect(Number(stats[0]?.getAttribute("x"))).toBeCloseTo(xAt(view.layout, 420), 1);
    viz.destroy();
    const running = draw(withSteps([{ now: 100 }, {}, {}, {}]), 0);
    const part = [...span(running.root, "job-a").querySelectorAll("rect.rv-tl-faint")].filter(shown);
    expect(Number(part[0]?.getAttribute("x"))).toBeCloseTo(xAt(running.view.layout, 100), 1);
    running.viz.destroy();
  });

  it("without a now line nothing is drawn as pending", () => {
    const { root, viz } = draw(example("timeline-parallel-requests"), 0);
    expect([...root.querySelectorAll("rect.rv-tl-faint, path.rv-tl-faint")].filter(shown)).toHaveLength(0);
    expect([...root.querySelectorAll(".rv-tl-now")].filter(shown)).toHaveLength(0);
    viz.destroy();
  });

  it("an event's diamond is faint while it is pending and changes when the line passes it", () => {
    const before = draw(example("timeline-parallel-requests"), 2, 300);
    const paint = () => before.root.querySelector('.rv-tl-event[data-id="paint"]');
    expect([...(paint()?.querySelectorAll("path.rv-tl-faint") ?? [])].filter(shown)).toHaveLength(1);
    before.viz.seek(2, 1500);
    before.viz.pause();
    expect([...(paint()?.querySelectorAll("path.rv-tl-faint") ?? [])].filter(shown)).toHaveLength(0);
    before.viz.destroy();
  });

  it("a global event has a guide line that dims with it", () => {
    const { root, viz } = draw(example("timeline-parallel-requests"), 5);
    const guides = [...root.querySelectorAll(".rv-tl-event-guide")].filter((g) => g.querySelector("line"));
    expect(guides).toHaveLength(1);
    expect(opacity(guides[0] ?? null)).toBeLessThan(1);
    viz.destroy();
  });

  it("with reduced motion a bar that moves is drawn twice, at its old and its new place, cross-fading", () => {
    const { root, viz } = draw(withSteps([{ times: { "job-a": { end: 120 } } }, {}, {}, {}]), 0, 100, "reduced");
    const bars = [...span(root, "job-a").querySelectorAll(".rv-tl-bar")].filter(shown);
    expect(bars).toHaveLength(2);
    expect(bars.map((bar) => Number(bar.getAttribute("opacity")))).toEqual([0.5, 0.5]);
    viz.destroy();
  });

  it("every span text in the examples sits on its reserved line, above its bar, and the lane label sits in the label column", () => {
    for (const name of ["timeline-parallel-requests", "timeline-nightly-jobs"]) {
      const { view, viz } = draw(example(name), 0);
      for (const [id, text] of view.layout.texts) {
        if (text.lane === null) {
          expect(text.y).toBeLessThan(view.layout.tabY);
          continue;
        }
        const lane = view.layout.lanes.get(text.lane);
        expect(lane && text.y < lane.bandTop && text.y > lane.top).toBe(true);
        expect(id.length).toBeGreaterThan(0);
      }
      for (const lane of view.layout.lanes.values()) expect(lane.labelY).toBeGreaterThan(lane.top);
      viz.destroy();
    }
  });
});
