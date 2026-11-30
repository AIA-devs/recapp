import { describe, expect, it } from "vitest";
import type { Rect } from "../src/layout/geometry.js";
import { example, type Json } from "./helpers.js";
import { capsScene, checklistView, close, notes, segmentHitsRect, show, tallScene, worldToScreen } from "./review-checklist-fixtures.js";

interface Placed {
  side: "left" | "right" | "over";
  crossed: string[];
  inGap: boolean;
}

function placed(input: Json, step: number, at: string, width: number, height: number, index = 0): Placed {
  const shown = show(input, width, height, step);
  const view = checklistView(shown);
  const screen = worldToScreen(shown);
  const own = view.layout.items.get(at);
  const found = notes(shown);
  const gap = view.layout.gap ? screen(view.layout.gap) : null;
  const others: [string, Rect][] = [];
  const state = shown.viz.steps[step] ? view.engine.state(step) : null;
  for (const [id, box] of view.layout.items) if (id !== at && state?.drawn.has(id)) others.push([id, screen(box.rect)]);
  close(shown);
  if (!own) throw new Error(`no item ${at}`);
  const body = screen(own.rect);
  const note = found[index];
  if (!note) throw new Error("no callout drawn");
  const box = note.box;
  const side = box.x + box.width <= body.x + 0.5 ? "left" : box.x >= body.x + body.width - 0.5 ? "right" : "over";
  const crossed = others.filter(([, rect]) => segmentHitsRect(note.leader, rect, 2)).map(([id]) => id);
  const inGap = gap !== null && box.x < gap.x + gap.width && gap.x < box.x + box.width && box.y < gap.y + gap.height && gap.y < box.y + box.height;
  return { side, crossed, inGap };
}

describe("review checklist: where callouts sit (section 3, SPEC section 13)", () => {
  it("control, 1280 by 720: the callout on an ask sits left of it, and its leader crosses no other item", () => {
    expect(placed(example("checklist-dark-mode"), 3, "emails", 1280, 720)).toEqual({ side: "left", crossed: [], inGap: false });
  });

  it("control, 1280 by 720: a callout on a work item sits right of it, one on a risk right of it", () => {
    expect(placed(capsScene(), 2, "w1", 1280, 720)).toEqual({ side: "right", crossed: [], inGap: false });
    expect(placed(capsScene(), 3, "race", 1280, 720)).toEqual({ side: "right", crossed: [], inGap: false });
  });

  it("390 by 700, the example: the callout on the ask \"emails\" sits left of it, and its leader crosses no other item", () => {
    expect(placed(example("checklist-dark-mode"), 3, "emails", 390, 700)).toEqual({ side: "left", crossed: [], inGap: false });
  });

  it.each([
    [640, 720],
    [390, 700],
  ])("%i by %i: a callout on a work item sits right of it, and its leader crosses no ask", (width, height) => {
    expect(placed(capsScene(), 2, "w1", width, height)).toEqual({ side: "right", crossed: [], inGap: false });
  });

  it.each([
    ["a3", "The person asked for this one first, in the opening message of the chat"],
    ["w3", "Only the iOS part is done so far; Android follows next week"],
  ])("1280 by 720, a scene drawn below scale 1 that passes the budget: the callout on %s sits on its side, its leader crossing no other item", (at, text) => {
    const input = tallScene(false);
    (input["steps"] as Json[])[2] = { check: { a2: "done" }, callout: [{ at, text }] };
    expect(placed(input, 2, at, 1280, 720)).toEqual({ side: at.startsWith("a") ? "left" : "right", crossed: [], inGap: false });
  });

  it("1280 by 720, a wide scene that passes the budget, callouts of the longest kind on an ask and a work item: each on its side", () => {
    const input = capsScene();
    for (const work of input["work"] as Json[]) work["details"] = ["PKCE with an S256 code challenge, RFC 7636 section 4.2 and 4.6"];
    const long = "x".repeat(10);
    const text = `The QA lead agreed on Monday that ${long} is enough for this release, and the rest goes to the next one`;
    (input["steps"] as Json[])[1] = { check: { a0: "done" }, callout: [{ at: "a2", text }, { at: "w2", text }] };
    expect(placed(input, 1, "a2", 1280, 720)).toEqual({ side: "left", crossed: [], inGap: false });
    expect(placed(input, 1, "w2", 1280, 720, 1)).toEqual({ side: "right", crossed: [], inGap: false });
  });

  it.each([
    [640, 720],
    [390, 700],
  ])("%i by %i: the callout on an ask sits left of it, and its leader crosses no other item", (width, height) => {
    expect(placed(capsScene(), 1, "a0", width, height)).toEqual({ side: "left", crossed: [], inGap: false });
  });
});
