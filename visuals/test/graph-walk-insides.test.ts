import { describe, expect, it } from "vitest";
import { openedFrames } from "../src/templates/graph-walk/frames.js";
import { clone, example, type Json } from "./helpers.js";
import { engineOf, errorsOf, warningsOf } from "./graph-walk-fixtures.js";
import { described } from "./selection-rig.js";

function both(): Json {
  const scene = clone(example("graph-walk-token-prices"));
  const edge = (scene["edges"] as Json[]).find((entry) => entry["id"] === "usdt-btcb") as Json;
  edge["inside"] = {
    template: "formula",
    lines: [{ id: "q-fee", label: "fee", terms: [{ sym: "F" }, "=", { id: "q-amount", sym: "a" }, "×", { id: "q-rate", sym: "r" }] }],
  };
  (scene["steps"] as Json[]).push({ say: "Open the other link.", open: "usdt-btcb" }, { say: "Put in the amount.", put: { "q-amount": 5 }, focus: ["q-fee"] }, { say: "Close it.", open: null });
  return scene;
}

const holderOf = (scene: Json, id: string) => engineOf(scene).model.insides.get(id);

describe("graph-walk holding an anatomy and a formula in one scene", () => {
  it("is valid, and each holder gets the inside of its own template", () => {
    expect(errorsOf(both())).toEqual([]);
    expect(holderOf(both(), "wbnb-x")?.template).toBe("anatomy");
    expect(holderOf(both(), "usdt-btcb")?.template).toBe("formula");
    expect(engineOf(both()).model.insideOwning("q-amount")?.holder).toBe("usdt-btcb");
    expect(engineOf(both()).model.insideOwning("side-x")?.holder).toBe("wbnb-x");
  });

  it("the kinds of the walk come first, then those of each inside in the order of the scene", () => {
    const kinds = [...engineOf(both()).kinds.entries()].sort((a, b) => a[1] - b[1]).map(([name]) => name);
    const at = (name: string) => kinds.indexOf(name);
    expect(["visit", "hop", "chip", "value", "fail", "taint"].map(at)).toEqual([...Array(6).keys()].map((i) => at("visit") + i));
    expect(at("taint")).toBeLessThan(at("figure"));
    expect(at("evaluate")).toBe(at("figure") + 1);
    expect(at("decide")).toBe(at("figure") + 2);
    expect(at("put")).toBe(at("decide") + 1);
    expect(at("strike")).toBe(at("put") + 1);
  });

  it("the fields of one inside change that inside only", () => {
    const engine = engineOf(both());
    const steps = (both()["steps"] as Json[]).length;
    expect(engine.state(steps - 2).lasting.formula.puts.get("q-amount")).toBe("5");
    expect(engine.model.anatomies.get("wbnb-x")?.text(steps - 2, "side-x.price")).toBe("?");
    expect(engine.state(10).lasting.formula.puts.size).toBe(0);
  });

  it("a step field names objects of its own inside", () => {
    const wrong = clone(both());
    Object.assign((wrong["steps"] as Json[])[10] as Json, { put: { "side-x": 1 } });
    expect(errorsOf(wrong).join("\n")).toContain("\"put\" names \"side-x\", which is a part, not a symbol.");
    const other = clone(both());
    Object.assign(((other["steps"] as Json[]).at(-2)) as Json, { figures: { "q-amount": "1" } });
    expect(errorsOf(other).join("\n")).toContain("No figure or readout with id \"q-amount\"");
  });

  it("a step that opens a holder and changes its inside warns, for either template", () => {
    const formula = clone(both());
    Object.assign(((formula["steps"] as Json[]).at(-3)) as Json, { put: { "q-amount": 1 } });
    expect(warningsOf(formula).join("\n")).toContain("opens \"usdt-btcb\" and changes what is inside it");
    const anatomy = clone(both());
    Object.assign((anatomy["steps"] as Json[])[9] as Json, { figures: { "side-x.price": "$1.20" } });
    expect(warningsOf(anatomy).join("\n")).toContain("opens \"wbnb-x\" and changes what is inside it");
    expect(warningsOf(both()).join("\n")).not.toContain("changes what is inside it");
  });

  it("every opened frame is estimated, whatever it holds", () => {
    const frames = openedFrames(engineOf(both()).model, engineOf(both()).machine);
    expect(frames.map((frame) => frame.id)).toEqual(["wbnb-x", "usdt-btcb"]);
    expect(frames[0]).toEqual({ id: "wbnb-x", kind: "edge", width: 69.65, height: 45.2 });
  });

  it("the objects of either inside are selected as their template says, inside the open holder", () => {
    const steps = (both()["steps"] as Json[]).length;
    const term = described(both(), "q-amount", steps - 2);
    expect(term.item).toMatchObject({ type: "term", template: "formula", label: "5" });
    expect(term.element.payload.openPath).toEqual(["usdt-btcb"]);
    expect(term.item.relations).toEqual([{ role: "inside", id: "q-fee", label: "fee" }]);
    const line = described(both(), "q-fee", steps - 2);
    expect(line.item.relations).toEqual(expect.arrayContaining([{ role: "inside", id: "usdt-btcb", label: "USDT – BTCB" }, { role: "contains", id: "q-amount", label: "5" }]));
    expect(described(both(), "usdt-btcb", steps - 2).item.relations).toEqual(expect.arrayContaining([{ role: "contains", id: "q-fee", label: "fee" }]));
    expect(described(both(), "side-x.price", 10).item).toMatchObject({ type: "figure", template: "anatomy" });
  });
});
