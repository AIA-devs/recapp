import { PICTURE } from "../src/core/picture.js";
import { createVizWithHost, type Viz } from "../src/runtime/viz.js";
import type { ChecklistView } from "../src/templates/checklist/view.js";
import type { Rect } from "../src/layout/geometry.js";
import type { Json } from "./helpers.js";
import { FakeHost } from "./host.js";

export function tallScene(title: boolean, asks = 7): Json {
  return {
    version: 1,
    template: "checklist",
    title: "Tall checklist",
    asks: Array.from({ length: asks }, (_, i) => ({ id: `a${String(i)}`, label: `Ask number ${String(i)} of the list`, details: ["What exactly was asked here", "And one more short line"], outcome: "How the work answered it" })),
    work: Array.from({ length: asks }, (_, i) => ({ id: `w${String(i)}`, label: `Work item ${String(i)}`, answers: [`a${String(i)}`] })),
    steps: [
      { say: "All of it." },
      { ...(title ? { title: "Checked on the way" } : {}), check: { a0: "done", a1: "partly" } },
      { check: { a2: "done" } },
      { check: { a3: "done" } },
    ],
  };
}

export function smallScene(): Json {
  return {
    version: 1,
    template: "checklist",
    title: "Dark mode",
    asks: [
      { id: "mode", label: "Dark mode" },
      { id: "keep", label: "Keep it" },
    ],
    work: [
      { id: "tokens", label: "Theme tokens", answers: ["mode"] },
      { id: "store", label: "Saved choice", answers: ["keep"] },
    ],
    steps: [{ say: "Two asks." }, { check: { mode: "done" } }, { check: { keep: "done" } }, { say: "Both done." }],
  };
}

export function unaskedScene(): Json {
  return {
    version: 1,
    template: "checklist",
    title: "Dark mode",
    asks: [{ id: "mode", label: "Dark mode" }],
    work: [
      { id: "tokens", label: "Theme tokens", answers: ["mode"] },
      { id: "buttons", label: "Button styles cleaned up everywhere", details: ["Both themes share one set"], change: "changed" },
    ],
    steps: [{ say: "One ask." }, { check: { mode: "done" } }, { say: "Not asked for." }, { say: "Done." }],
  };
}

export function noWorkScene(): Json {
  return {
    version: 1,
    template: "checklist",
    title: "Only asks and risks",
    asks: [
      { id: "fix", label: "Fix" },
      { id: "ship", label: "Ship" },
    ],
    risks: [{ id: "nightly", label: "Might break the nightly export job", level: "medium", details: ["The export reads the old column until Friday"], about: ["fix"] }],
    steps: [{ say: "Two asks." }, { check: { fix: "not-done" } }, { check: { ship: "done" } }, { say: "One risk." }],
  };
}

export function capsScene(): Json {
  const labels = ["OAuth2 PKCE for the iOS app", "SSO via SAML with Okta", "GDPR export in JSON and CSV", "HTTP 429 retry, Retry-After", "WebSocket reconnect"];
  return {
    version: 1,
    template: "checklist",
    title: "Auth work",
    asks: labels.map((label, i) => ({ id: `a${String(i)}`, label, details: ["MUST pass QA on iOS 17, Android 14, Chrome 120"], outcome: "Shipped in v2.4.0 behind FLAG_NEW_AUTH" })),
    work: labels.map((_, i) => ({ id: `w${String(i)}`, label: `AuthService.ts module ${String(i)}`, details: ["PKCE + S256 code challenge, RFC 7636 4.2"], answers: [`a${String(i)}`] })),
    risks: [
      { id: "race", label: "Token refresh RACE on iOS", level: "high", details: ["Two TABS may refresh the SAME token at once"], about: ["a0"] },
      { id: "skew", label: "SAML clock SKEW", level: "low", about: ["a1"] },
    ],
    steps: [
      { say: "All of it." },
      { check: { a0: "done" }, callout: [{ at: "a0", text: "Agreed with the QA lead on Monday" }] },
      { check: { a1: "partly" }, callout: [{ at: "w1", text: "Only the iOS part is done" }] },
      { check: { a2: "done" }, callout: [{ at: "race", text: "Seen twice in staging" }] },
    ],
  };
}

export interface Shown {
  host: FakeHost;
  viz: Viz;
  container: HTMLElement;
}

export function show(input: Json, width: number = PICTURE.width, height: number = PICTURE.height, step = -1): Shown {
  const host = new FakeHost(width, height);
  const container = host.container();
  const viz = createVizWithHost(host, container, input, { step: -1, motion: "full" });
  host.frame();
  if (step >= 0) {
    viz.seek(step, viz.steps[step]?.minMs ?? 0);
    host.frame();
  }
  return { host, viz, container };
}

export function zoomOf(shown: Shown): number {
  const transform = shown.container.querySelector(".rv-world")?.getAttribute("transform") ?? "";
  const scale = /scale\(([-\d.e]+)/.exec(transform);
  return scale ? Number(scale[1]) : 1;
}

export function worldToScreen(shown: Shown): (rect: Rect) => Rect {
  const transform = shown.container.querySelector(".rv-world")?.getAttribute("transform") ?? "";
  const translate = /translate\(([-\d.e]+)[ ,]+([-\d.e]+)\)/.exec(transform);
  const tx = translate ? Number(translate[1]) : 0;
  const ty = translate ? Number(translate[2]) : 0;
  const s = zoomOf(shown);
  return (rect) => ({ x: tx + rect.x * s, y: ty + rect.y * s, width: rect.width * s, height: rect.height * s });
}

export function checklistView(shown: Shown): ChecklistView {
  const views = (shown.viz as unknown as { views: Map<number, { view: unknown }> }).views;
  const placed = views.get(0);
  if (!placed) throw new Error("no view");
  return placed.view as ChecklistView;
}

export interface Note {
  box: Rect;
  leader: [number, number, number, number];
}

export function notes(shown: Shown): Note[] {
  const out: Note[] = [];
  for (const root of Array.from(shown.container.querySelectorAll(".rv-note"))) {
    if (root.getAttribute("opacity") === "0" || root.getAttribute("visibility") === "hidden") continue;
    const box = root.querySelector(".rv-note-box");
    const leader = root.querySelector(".rv-note-leader");
    if (!box || !leader) continue;
    const n = (el: Element, name: string) => Number(el.getAttribute(name));
    out.push({ box: { x: n(box, "x"), y: n(box, "y"), width: n(box, "width"), height: n(box, "height") }, leader: [n(leader, "x1"), n(leader, "y1"), n(leader, "x2"), n(leader, "y2")] });
  }
  return out;
}

export function segmentHitsRect(segment: readonly [number, number, number, number], rect: Rect, inset = 1): boolean {
  const [x1, y1, x2, y2] = segment;
  for (let k = 0; k <= 100; k++) {
    const x = x1 + ((x2 - x1) * k) / 100;
    const y = y1 + ((y2 - y1) * k) / 100;
    if (x > rect.x + inset && x < rect.x + rect.width - inset && y > rect.y + inset && y < rect.y + rect.height - inset) return true;
  }
  return false;
}

export function close(shown: Shown): void {
  shown.viz.destroy();
  shown.host.window.close();
}
