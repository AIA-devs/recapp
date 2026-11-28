// Review V4 of the sequence template, round 1: the picture at layout level (section 13), validation hints,
// and the catalog against the schemas (section 12). The layout is computed with the same measure the tests'
// FakeHost uses; the browser file checks the same facts with real fonts.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import type { Rect } from "../src/core/template.js";
import { validateVisual } from "../src/delivery.js";
import { validateScene } from "../src/index.js";
import { badgeWidthFor, BADGE } from "../src/render/facts.js";
import { TEXT } from "../src/render/fonts.js";
import { estimateMeasure, wrap } from "../src/render/measure.js";
import { computeSequenceLayout, REFERENCE_ASPECT, type SequenceLayout } from "../src/templates/sequence/layout.js";
import { SequenceModel } from "../src/templates/sequence/model.js";
import { shapePaths } from "../src/templates/sequence/shapes.js";
import type { SequenceScene } from "../src/templates/sequence/types.js";
import { clone, example, type Json } from "./helpers.js";
import { sequenceFixture } from "./sequence-fixtures.js";

const ROOT = new URL("../", import.meta.url);
const GLYPH = 9;

function fixture(name: string): Json {
  return JSON.parse(readFileSync(new URL(`test/fixtures/review-sequence/${name}.json`, ROOT), "utf8")) as Json;
}

function layoutOf(input: Json): { scene: SequenceScene; layout: SequenceLayout } {
  const result = validateScene(input);
  if (!result.ok) throw new Error(JSON.stringify(result.issues));
  const scene = result.value as SequenceScene;
  return { scene, layout: computeSequenceLayout(new SequenceModel(scene), estimateMeasure, REFERENCE_ASPECT) };
}

function overlaps(a: Rect, b: Rect, slack = 0.5): boolean {
  return Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > slack && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > slack;
}

/** Messages whose label (at rest) covers the lifeline of a participant that is not one of its two ends. */
function labelsOnForeignLifelines(input: Json): string[] {
  const { scene, layout } = layoutOf(input);
  const out: string[] = [];
  for (const message of scene.messages) {
    const placed = layout.messages.get(message.id);
    const label = placed?.route.label;
    if (!placed || !label || placed.self) continue;
    for (const [id, head] of layout.heads) {
      if (id === message.from || id === message.to) continue;
      if (head.x > label.x + 1 && head.x < label.x + label.width - 1) out.push(`${message.id} on ${id}`);
    }
  }
  return out;
}

/** Messages whose status glyph (at the midpoint of the line) sits on the lifeline of a participant that is not one of its ends. */
function glyphsOnForeignLifelines(input: Json): string[] {
  const { scene, layout } = layoutOf(input);
  const statused = new Set(((input["steps"] as Json[]) ?? []).flatMap((step) => Object.entries((step["set"] as Record<string, Json> | undefined) ?? {}).filter(([, patch]) => typeof patch["status"] === "string" && patch["status"] !== "idle").map(([id]) => id)));
  const out: string[] = [];
  for (const message of scene.messages) {
    const placed = layout.messages.get(message.id);
    if (!placed || placed.self || !statused.has(message.id)) continue;
    for (const [id, head] of layout.heads) {
      if (id === message.from || id === message.to) continue;
      if (Math.abs(head.x - placed.route.mid.x) < GLYPH) out.push(`${message.id} on ${id}`);
    }
  }
  return out;
}

interface HeadFacts {
  id: string;
  body: Rect;
  label: Rect;
  status: Rect;
  badge: Rect | null;
}

/** Where the view draws each fact of a participant head, from the same layout and shape constants. */
function headFacts(input: Json, step: number): HeadFacts[] {
  const { scene, layout } = layoutOf(input);
  const badges = new Map<string, string | null>();
  ((input["steps"] as Json[]) ?? []).slice(0, step + 1).forEach((s) => {
    for (const [id, patch] of Object.entries((s["set"] as Record<string, Json> | undefined) ?? {})) if ("badge" in patch) badges.set(id, (patch["badge"] as string | null) ?? null);
  });
  return scene.participants.map((participant) => {
    const head = layout.heads.get(participant.id);
    if (!head) throw new Error(participant.id);
    const { box, rect } = head;
    const paths = shapePaths(box);
    const labelX = box.centred ? box.textX - box.textWidth / 2 : box.textX;
    // The view centres the text block of the label between textTop and textBottom.
    const lines = wrap(participant.label, TEXT.label, box.textWidth, estimateMeasure).length;
    const textHeight = lines * TEXT.label.line;
    const labelTop = box.textTop + (box.textBottom - box.textTop - textHeight) / 2;
    const value = badges.get(participant.id) ?? null;
    let badge: Rect | null = null;
    if (value !== null) {
      const width = badgeWidthFor(value, estimateMeasure);
      const x = rect.x + paths.badge.x + (paths.badgeAlign === "end" ? BADGE.overhang - width : -BADGE.overhang);
      badge = { x, y: rect.y + paths.badge.y - BADGE.height / 2, width, height: BADGE.height };
    }
    return {
      id: participant.id,
      body: rect,
      label: { x: rect.x + labelX, y: rect.y + labelTop, width: box.textWidth, height: textHeight },
      status: { x: rect.x + paths.status.x - GLYPH, y: rect.y + paths.status.y - GLYPH, width: 2 * GLYPH, height: 2 * GLYPH },
      badge,
    };
  });
}

function badgeClashes(input: Json, step: number): string[] {
  const heads = headFacts(input, step);
  const out: string[] = [];
  for (const a of heads) {
    if (!a.badge) continue;
    if (overlaps(a.badge, a.label)) out.push(`${a.id}: badge over its own label`);
    if (overlaps(a.badge, a.status)) out.push(`${a.id}: badge over its own status glyph`);
    for (const b of heads) {
      if (b.id === a.id) continue;
      if (overlaps(a.badge, b.body)) out.push(`${a.id}: badge over the head of ${b.id}`);
      if (overlaps(a.badge, b.status)) out.push(`${a.id}: badge over the status glyph of ${b.id}`);
      if (b.badge && overlaps(a.badge, b.badge) && a.id < b.id) out.push(`${a.id}: badge over the badge of ${b.id}`);
    }
  }
  return out;
}

describe("review V4: a message label or status glyph never sits on a lifeline it does not belong to (section 13)", () => {
  it("three participants: a message from the first to the third keeps its label off the middle lifeline", () => expect(labelsOnForeignLifelines(fixture("across"))).toEqual([]));

  it("the catalog example sequence-login: no label sits on the API's lifeline", () => expect(labelsOnForeignLifelines(example("sequence-login"))).toEqual([]));

  it("the status glyph at the midpoint of a long message is not drawn on a lifeline of a third party", () => expect(glyphsOnForeignLifelines(fixture("across"))).toEqual([]));
});

describe("review V4: a badge covers no text, no glyph and no other participant (3.7, section 13)", () => {
  it("every kind with a badge of 12 characters, the recommended limit", () => expect(badgeClashes(fixture("facts"), 0)).toEqual([]));

  it("the builder's combos fixture: the badge of the cloud Foxtrot does not cover its label", () => expect(badgeClashes(sequenceFixture("combos"), 0)).toEqual([]));

  it("the builder's long-text fixture at step 1: the badge of the identity provider does not cover its label", () => expect(badgeClashes(sequenceFixture("long-text"), 1)).toEqual([]));
});

describe("review V4: hints a model can repair from (11, Validation)", () => {
  const scene: Json = {
    version: 1,
    template: "sequence",
    title: "Hint",
    participants: [
      { id: "api", kind: "service", label: "API" },
      { id: "cache", kind: "cache", label: "Cache", hidden: true },
    ],
    messages: [{ id: "warm", from: "api", to: "cache", label: "warm" }],
    steps: [{ say: "a" }, { say: "b", at: "end", focus: ["warm"] }, { say: "c" }, { say: "d" }],
  };

  it("focus on a message the cursor has passed but whose participant is hidden: the hint says to show the participant, not to move the cursor", () => {
    const result = validateScene(scene);
    expect(result.ok).toBe(false);
    const issue = result.ok ? undefined : result.issues.find((i) => i.path === "steps[1].focus[0]");
    expect(issue?.message).toContain("cache");
    expect(issue?.hint ?? "").not.toMatch(/Move the cursor/);
    expect(issue?.hint ?? "").toMatch(/show/i);
  });

  it("a callout on the message at the cursor whose participant is hidden: the same", () => {
    const input = clone(scene);
    (input["steps"] as Json[])[1] = { say: "b", at: "warm", callout: [{ at: "warm", text: "x" }] };
    const result = validateScene(input);
    const issue = result.ok ? undefined : result.issues.find((i) => i.path === "steps[1].callout[0].at");
    expect(issue?.hint ?? "").not.toMatch(/Move the cursor/);
  });
});

describe("review V4: the catalog file of sequence against the schemas the code validates with (section 12)", () => {
  interface AjvValidate {
    (data: unknown): boolean;
    errors?: unknown[] | null;
  }
  interface AjvInstance {
    compile(schema: object): AjvValidate;
    addSchema(schema: object, key: string): void;
    getSchema(key: string): AjvValidate | undefined;
  }
  const Ajv = createRequire(import.meta.url)("ajv") as new (options: object) => AjvInstance;
  const entry = JSON.parse(readFileSync(new URL("catalog/sequence.json", ROOT), "utf8")) as { dataSchema: Json; stepSchema: Json; example: { data: Json; steps: Json[] } };
  const draft7 = (schema: Json): Json => {
    const { $schema: _schema, ...rest } = clone(schema);
    return rest;
  };
  const ajv = new Ajv({ allErrors: true, unknownFormats: "ignore" });
  ajv.addSchema(draft7(entry.stepSchema), "step");
  const steps = ajv.getSchema("step#/$defs/steps");
  const data = ajv.compile(draft7(entry.dataSchema));

  it("the example passes both schemas, validateVisual, and has no warning", () => {
    expect(data(entry.example.data)).toBe(true);
    expect(steps?.(entry.example.steps)).toBe(true);
    const result = validateVisual({ template: "sequence", data: entry.example.data, steps: entry.example.steps });
    expect(result.ok).toBe(true);
    expect(result.warnings).toEqual([]);
  });

  it("the schema and the validator agree on a message with hidden, a message without label, a bad style and a step with send", () => {
    const withMessage = (patch: Json): Json => {
      const copy = clone(entry.example.data);
      const messages = copy["messages"] as Json[];
      messages[0] = { ...messages[0], ...patch };
      return copy;
    };
    const noLabel = clone(entry.example.data);
    delete ((noLabel["messages"] as Json[])[0] as Json)["label"];
    for (const bad of [withMessage({ hidden: false }), withMessage({ style: "data" }), noLabel]) {
      expect(data(bad)).toBe(false);
      expect(validateVisual({ template: "sequence", data: bad, steps: entry.example.steps }).ok).toBe(false);
    }
    const send = [...entry.example.steps.slice(0, 1), { send: [{ path: ["browser", "api"] }] }];
    expect(steps?.(send)).toBe(false);
    expect(validateVisual({ template: "sequence", data: entry.example.data, steps: send }).ok).toBe(false);
  });
});
