// Review V11 of the tree template, round 1: is the size estimate of section 8.3 a safe bound for the picture
// the runtime draws? SPEC 3.9 counts the runtime's padding and the step title, and SPEC 13 promises 11 px
// labels in 1280 by 720 for every scene that passes the budget. The drawn size is computed as the runtime fits
// the picture: the view's bounds at "all" at every step, 36 px of padding on each side, the title inset and the
// 1.35 cap, with the node measure. Chromium agrees: the B1 scene is drawn at 10.67 px there, the B2 scene at
// 10.73 px. Every scene below is within every recommended limit of section 12 and SPEC 3.9.
// See visuals/reviews/V11-tree-round-1.md, B1 and B2.
import { describe, expect, it } from "vitest";
import { validateScene } from "../src/index.js";
import { PICTURE } from "../src/core/picture.js";
import { TEXT } from "../src/render/fonts.js";
import { titleInset } from "../src/render/hud-layout.js";
import { estimateMeasure } from "../src/render/measure.js";
import { TreeEngine } from "../src/templates/tree/engine.js";
import type { TreeScene } from "../src/templates/tree/types.js";
import type { TreeView } from "../src/templates/tree/view.js";
import type { Json } from "./helpers.js";
import { FakeHost } from "./host.js";

function valid(input: Json): TreeScene {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.value as TreeScene;
}

function sizeWarned(input: Json): boolean {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.warnings.some((warning) => /label sizes/.test(warning.message));
}

function limitWarnings(input: Json): string[] {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  return result.warnings.map((warning) => warning.message);
}

// The smallest label of the picture at "all", over every step, as the runtime fits it in 1280 by 720.
function drawnLabelPx(input: Json): number {
  const scene = valid(input);
  const engine = new TreeEngine(scene);
  const view = engine.createView({ document: new FakeHost(PICTURE.width, PICTURE.height).document, measure: estimateMeasure, idPrefix: "rv", aspect: PICTURE.width / PICTURE.height }) as TreeView;
  const titles = scene.steps.flatMap((step) => (step.title !== undefined ? [step.title] : []));
  const top = titleInset(titles, PICTURE.width, estimateMeasure);
  let smallest = Infinity;
  for (let step = -1; step < engine.stepCount; step++) {
    const rect = view.bounds({ kind: "all" }, { step, frame: null }).rect;
    const zoom = Math.min((PICTURE.width - 2 * PICTURE.pad) / rect.width, (PICTURE.height - top - 2 * PICTURE.pad) / rect.height, PICTURE.maxScale);
    smallest = Math.min(smallest, TEXT.label.size * zoom);
  }
  return smallest;
}

// B1. A list of 25 rows: src, three folders of seven files. With a step title and one callout of 90 characters
// on the last row. Section 8.3 counts 2.0 × 25 = 50 rows tall, + 6.0 padding + 2.9 title = 58.9: no warning.
// The layout reserves the callout's reach below the last row (8.1, "Callout margin"), three more rows here,
// which section 8.3 never counts: the picture is 57.5 label sizes tall without padding.
const C90 = "Runs once on deploy and creates the refunds table, with a foreign key to the orders table.";

function tallList(title: boolean, callout: "last" | "first" | null): Json {
  const folders = [0, 1, 2].map((k) => ({ id: `d${String(k)}`, kind: "folder", label: `module-${String(k)}`, children: Array.from({ length: 7 }, (_, i) => ({ id: `f${String(k)}-${String(i)}`, kind: "file", label: `file-${String(i)}.ts` })) }));
  const first: Json = { say: "Every file." };
  if (title) first["title"] = "Every file of the change";
  if (callout) first["callout"] = [{ at: callout === "last" ? "f2-6" : "r", text: C90 }];
  return { version: 1, template: "tree", title: "Files", look: "list", nodes: [{ id: "r", kind: "folder", label: "src", children: folders }], steps: [first, { say: "Two." }, { say: "Three." }, { say: "Four." }] };
}

// B2. The tree look: App, then Cart with three callouts in one step, then five chains of three nodes, depth 4.
// 17 nodes, at most 5 at a depth, 3 callouts in a step, each under 90 characters. Section 8.3 counts the depths
// with 2.4 between them: 48.6 tall with the padding and the title, no warning. The layout makes the gap under
// Cart grow by 8 px until no connector crosses Cart's own tall slot (layout.ts:327-333), to 247 px: 19 label sizes.
const SLOT_TEXTS = ["Reads the totals from the cart store, not from the server.", "Renders once per request.", "Shows a spinner while the prices load from the pricing service."];

function tallSlot(levels: number, stack: number, title: boolean): Json {
  const chain = (i: number, d: number): Json => ({ id: `k${String(i)}-${String(d)}`, kind: "component", label: `Row${String(i)}.${String(d)}`, children: d < levels ? [chain(i, d + 1)] : [] });
  const first: Json = { say: "The cart page." };
  if (title) first["title"] = "Where the cart page gets its totals";
  return {
    version: 1,
    template: "tree",
    title: "Cart",
    look: "tree",
    nodes: [{ id: "root", kind: "component", label: "App", children: [{ id: "p", kind: "component", label: "Cart", sublabel: "the cart page", children: Array.from({ length: 5 }, (_, i) => chain(i, 2)) }] }],
    steps: [first, { say: "Three facts.", callout: SLOT_TEXTS.slice(0, stack).map((text) => ({ at: "p", text })) }, { say: "Three." }, { say: "Four." }],
  };
}

describe("review V11 tree, B1: the list's estimate counts the callout reach that the layout reserves below the last row (8.1, 8.3, SPEC 3.9, SPEC 13)", () => {
  it("the B1 scene is within every recommended limit, so only the size budget may warn", () => {
    expect(limitWarnings(tallList(true, "last"))).toEqual([]);
  });

  it.each([
    ["25 rows, a step title, a 90-character callout on the last row (drawn at 10.67 px)", tallList(true, "last")],
    ["25 rows, a 90-character callout on the last row, no title (drawn at 11.26 px: passes)", tallList(false, "last")],
    ["25 rows, a step title, the callout on the first row (drawn at 11.91 px: passes)", tallList(true, "first")],
  ])("%s", (_name, input) => {
    if (sizeWarned(input)) return;
    expect(drawnLabelPx(input)).toBeGreaterThanOrEqual(PICTURE.minText);
  });
});

describe("review V11 tree, B2: the tree's estimate counts the gap the layout adds so that no connector crosses a callout slot (8.2, 8.3, SPEC 3.9, SPEC 13)", () => {
  it("the B2 scene is within every recommended limit, so only the size budget may warn", () => {
    expect(limitWarnings(tallSlot(4, 3, true))).toEqual([]);
  });

  it.each([
    ["depth 4, three callouts on Cart, a step title (drawn at 10.61 px)", tallSlot(4, 3, true)],
    ["depth 4, three callouts on Cart, no title (drawn at 11.20 px: passes)", tallSlot(4, 3, false)],
    ["depth 3, three callouts on Cart, a step title (drawn at 11.86 px: passes)", tallSlot(3, 3, true)],
  ])("%s", (_name, input) => {
    if (sizeWarned(input)) return;
    expect(drawnLabelPx(input)).toBeGreaterThanOrEqual(PICTURE.minText);
  });

  // Section 8.3 by hand: App 1.3 + 2.4 = 3.7; Cart's row is its slot, 3 × (ceil(chars / 20) × 1.3 + 1.2):
  // 58 → 3 lines, 25 → 2, 63 → 4, so 5.1 + 3.8 + 6.4 = 15.3; three depths of 3.7; four gaps of 2.4.
  // 3.7 + 15.3 + 3 × 3.7 + 4 × 2.4 = 39.7 tall, + 6.0 + 2.9 = 48.6.
  it("the gap under a node with a tall slot is the 2.4 of section 8.3, or the estimate counts what the layout adds", () => {
    const scene = valid(tallSlot(4, 3, true));
    const engine = new TreeEngine(scene);
    const view = engine.createView({ document: new FakeHost(1280, 720).document, measure: estimateMeasure, idPrefix: "rv", aspect: 1280 / 720 }) as TreeView;
    const layout = view.layout;
    if (layout.look !== "tree") throw new Error("not the tree look");
    const cart = layout.boxes.get("p");
    const child = layout.boxes.get("k0-2");
    if (!cart?.slot || !child) throw new Error("no boxes");
    const gapInLabels = (child.body.y - Math.max(cart.body.y + cart.body.height, cart.slot.y + cart.slot.height)) / TEXT.label.size;
    if (sizeWarned(tallSlot(4, 3, true))) return;
    expect(gapInLabels).toBeLessThanOrEqual(2.4 + 0.01);
  });
});
