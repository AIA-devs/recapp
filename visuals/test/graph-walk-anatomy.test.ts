import { describe, expect, it } from "vitest";
import { listSteps } from "../src/scenes.js";
import { computeGwLayout, S } from "../src/templates/graph-walk/layout.js";
import { openedFrames } from "../src/templates/graph-walk/frames.js";
import { estimateMeasure } from "../src/render/measure.js";
import { clone, example, type Json } from "./helpers.js";
import { engineOf, errorsOf, result, warningsOf } from "./graph-walk-fixtures.js";
import { described } from "./selection-rig.js";

const prices = () => example("graph-walk-token-prices");

function edited(change: (copy: Json) => void): Json {
  const copy = clone(prices());
  change(copy);
  return copy;
}

function inside(copy: Json): Json {
  return ((copy["edges"] as Json[]).find((edge) => edge["id"] === "wbnb-x") as Json)["inside"] as Json;
}

const has = (list: string[], pattern: RegExp) => expect(list.some((line) => pattern.test(line)), `${String(pattern)} in\n${list.join("\n")}`).toBe(true);

describe("graph-walk with an anatomy inside (anatomy section 15, composition section 22)", () => {
  it("the example is valid; the objects of the inside share the id space, figures included", () => {
    expect(errorsOf(prices())).toEqual([]);
    const model = engineOf(prices()).model;
    expect(model.inner("wbnb-x")).toEqual(expect.arrayContaining(["pool-x", "side-x", "side-x.price", "rule-x", "v-x", "stored-x", "total-x", "floor-x", "write-x"]));
    expect(model.kindOf("side-x.price")).toBe("inner");
    expect(model.get("pool-x")?.containers).toEqual(["wbnb-x"]);
    expect(model.get("side-x.price")?.containers).toEqual(["side-x"]);
  });

  it("the open frame hugs the anatomy's picture: its size is the anatomy's layout, and the place scales it", () => {
    const engine = engineOf(prices());
    const layout = computeGwLayout(engine.model, engine.machine, estimateMeasure);
    const open = layout.opens.get("wbnb-x");
    expect(open?.anatomy).toBeTruthy();
    expect(open?.inside.width).toBeCloseTo(open?.anatomy?.size.width ?? 0, 5);
    expect(open?.inside.height).toBeCloseTo(open?.anatomy?.size.height ?? 0, 5);
    expect(open?.frame.width).toBeCloseTo((open?.inside.width ?? 0) + 2.4 * S, 5);
    expect(open?.bounds.width).toBeLessThanOrEqual((open?.place.width ?? 0) + 0.5);
  });

  it("the opened frame is estimated as composition section 22.6 says: 69.65 by 45.2 for wbnb-x", () => {
    const engine = engineOf(prices());
    expect(openedFrames(engine.model, engine.machine)).toEqual([{ id: "wbnb-x", kind: "edge", width: 69.65, height: 45.2 }]);
  });

  it("a frame over the budget gets a warning that names it", () => {
    const wide = edited((s) => {
      const parts = inside(s)["parts"] as Json[];
      for (const id of ["c", "d"]) parts.push({ id: `side-${id}`, label: `A long label of another part ${id}`, amount: "1,000,000", price: "$1,000,000", value: "$1,000,000,000" });
      for (const part of parts) part["label"] = `${String(part["label"])} with a long name`;
    });
    has(warningsOf(wide), /Opened, edge "wbnb-x" is about \d+ label sizes wide/);
  });

  it("the inside is checked as an anatomy, with the paths of the whole scene", () => {
    has(errorsOf(edited((s) => (((inside(s)["parts"] as Json[])[1] as Json)["price"] = ""))), /edges\[2\]\.inside\.parts\[1\]\.price: Part "side-x" has an empty "price"/);
    has(errorsOf(edited((s) => delete inside(s)["whole"])), /edges\[2\]\.inside\.whole: An anatomy needs a "whole"/);
    has(errorsOf(edited((s) => (inside(s)["illustrative"] = true))), /edges\[2\]\.inside\.illustrative: "illustrative" belongs to the whole scene, not to an inside\./);
    has(errorsOf(edited((s) => (inside(s)["nodes"] = []))), /Unknown field "nodes"|has no field "nodes"/);
    has(errorsOf(edited((s) => (((inside(s)["rule"] as Json)["terms"] as Json[]).push({ id: "r", text: "1", result: true })))), /A rule has no "result" term/);
  });

  it("an id of the inside that another object uses is refused", () => {
    has(errorsOf(edited((s) => (((inside(s)["parts"] as Json[])[0] as Json)["id"] = "wbnb"))), /already used/);
  });

  it("the step fields of the inside name objects of the inside", () => {
    const step = (patch: Json) => edited((s) => Object.assign((s["steps"] as Json[])[10] as Json, patch));
    has(errorsOf(step({ figures: { "side-x.cost": "1" } })), /steps\[10\]\.figures\["side-x\.cost"\]: No figure or readout with id "side-x\.cost"/);
    has(errorsOf(step({ figures: { wbnb: "1" } })), /No figure or readout with id "wbnb"/);
    has(errorsOf(step({ figures: { "side-x": "1" } })), /"side-x" is a part/);
    has(errorsOf(step({ evaluate: { "total-x": true } })), /"evaluate" names "total-x", which is not a rule/);
    has(errorsOf(step({ decide: { "write-x": "keep" } })), /Decision "write-x" has no outcome "keep"/);
    expect(errorsOf(step({ figures: { "side-x.price": "$1.20" } }))).toEqual([]);
  });

  it("a step that opens the edge and changes its inside gets a warning", () => {
    const scene = edited((s) => Object.assign((s["steps"] as Json[])[9] as Json, { figures: { "side-x.price": "$1.20" } }));
    has(warningsOf(scene), /Step 10 opens "wbnb-x" and changes what is inside it/);
  });

  it("a ghost inside cannot be marked, and a threshold takes only idle, ok, error and off", () => {
    const withGhost = edited((s) => {
      (inside(s)["ghosts"] = [{ id: "inner-ghost", of: "write-x", label: "nope", hidden: true }]);
      Object.assign((s["steps"] as Json[])[10] as Json, { mark: { "inner-ghost": "added" } });
    });
    has(errorsOf(withGhost), /"inner-ghost" is a ghost, which cannot be marked/);
    has(errorsOf(edited((s) => Object.assign((s["steps"] as Json[])[11] as Json, { set: { "floor-x": { status: "active" } } }))), /cannot have the status "active"/);
  });

  it("the steps that evaluate and decide carry the actions of the anatomy, after the walk's kinds", () => {
    const rows = (step: number) => (listSteps(prices())[step]?.actions ?? []).map((action) => `${action.id} [${action.targets.join(",")}] ${String(action.start)}+${String(action.duration)}`);
    expect(rows(9)).toEqual(["camera [wbnb-x] 0+800", "open [wbnb-x] 0+800", "focus [] 800+800"]);
    expect(rows(10)).toEqual(["pulse:side-x [side-x] 0+300", "callout:0 [side-x] 0+300", "evaluate:rule-x [rule-x] 0+800"]);
    expect(rows(11)).toEqual(["set:floor-x [floor-x] 0+800", "focus [write-x,stored-x] 0+800", "decide:write-x [write-x] 0+800"]);
    const kinds = engineOf(prices()).kinds;
    expect(kinds.get("figure")).toBeGreaterThan(kinds.get("hop") ?? 0);
    expect(kinds.get("evaluate")).toBeGreaterThan(kinds.get("figure") ?? 0);
  });

  it("the objects of the inside are selected with the patterns of the anatomy, inside the open edge", () => {
    const { item, element } = described(prices(), "side-x.price", 10);
    expect(item).toMatchObject({ type: "figure", label: "X side, price", template: "anatomy" });
    expect(element.payload.openPath).toEqual(["wbnb-x"]);
    const whole = described(prices(), "pool-x", 10);
    expect(whole.item.relations).toEqual(expect.arrayContaining([{ role: "inside", id: "wbnb-x", label: "V3 0.05%" }]));
    expect(described(prices(), "wbnb-x", 10).item.relations).toEqual(expect.arrayContaining([{ role: "contains", id: "pool-x", label: "Pool WBNB / X" }]));
  });

  it("two anatomies in one scene act on the instance whose ids they name", () => {
    const scene = edited((s) => {
      const second = clone(inside(s)) as Json;
      const rename = (value: unknown): unknown => {
        if (Array.isArray(value)) return value.map(rename);
        if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, (key === "id" || key === "figure" || key === "of") && typeof entry === "string" ? `q-${entry}` : rename(entry)]));
        return value;
      };
      const edge = { id: "usdt-btcb", inside: rename(second) };
      const found = (s["edges"] as Json[]).find((entry) => entry["id"] === "usdt-btcb") as Json;
      Object.assign(found, edge);
      Object.assign((s["steps"] as Json[])[10] as Json, { figures: { "q-side-x.price": "$9" } });
      delete ((s["steps"] as Json[])[10] as Json)["callout"];
    });
    expect(errorsOf(scene)).toEqual([]);
    const engine = engineOf(scene);
    expect(engine.model.anatomies.get("usdt-btcb")?.text(10, "q-side-x.price")).toBe("$9");
    expect(engine.model.anatomies.get("wbnb-x")?.text(10, "side-x.price")).toBe("?");
    expect(result(scene).errors).toEqual([]);
  });

  it("a node can hold an anatomy too: it is opened with stubs for its edges", () => {
    const scene = edited((s) => {
      const node = (s["nodes"] as Json[]).find((entry) => entry["id"] === "cake") as Json;
      node["inside"] = { template: "anatomy", whole: { id: "cake-card", label: "CAKE price" }, parts: [{ id: "cake-src", label: "Feed", value: "$2.41" }] };
      (s["steps"] as Json[])[4] = { say: "Open the node.", open: "cake" };
      (s["steps"] as Json[])[5] = { say: "Close.", open: null };
    });
    const engine = engineOf(scene);
    expect(engine.model.anatomies.has("cake")).toBe(true);
    const layout = computeGwLayout(engine.model, engine.machine, estimateMeasure);
    expect(layout.opens.get("cake")?.kind).toBe("node");
    expect(layout.opens.get("cake")?.anatomy).toBeTruthy();
    expect(layout.opens.get("cake")?.stubs.length).toBeGreaterThan(0);
  });
});
