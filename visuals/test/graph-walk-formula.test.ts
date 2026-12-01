import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { listSteps } from "../src/scenes.js";
import { estimateMeasure } from "../src/render/measure.js";
import { computeGwLayout } from "../src/templates/graph-walk/layout.js";
import { clone, type Json } from "./helpers.js";
import { rig } from "./selection-rig.js";
import { engineOf, errorsOf, warningsOf } from "./graph-walk-fixtures.js";

function scene(): Json {
  return JSON.parse(readFileSync("test/fixtures/graph-walk/edge-formula.json", "utf8")) as Json;
}

function insideOf(input: Json): Json {
  return ((input["edges"] as Json[])[0] as Json)["inside"] as Json;
}

function opacityOf(el: Element | null): number {
  let out = 1;
  for (let node: Element | null = el; node; node = node.parentElement) {
    if (node.getAttribute("visibility") === "hidden") return 0;
    const value = node.getAttribute("opacity");
    if (value !== null) out *= Number(value);
  }
  return out;
}

function at(input: Json, step: number, ms = 5000) {
  const r = rig(input, step);
  r.viz.seek(step, ms);
  r.host.frame();
  return r;
}

const shown = (root: Element): string[] => [...root.querySelectorAll(".rv-gw-open-formula text.rv-fm-t")].filter((el) => opacityOf(el) > 0.01).map((el) => el.textContent ?? "");

describe("graph-walk: an edge that holds a formula (composition section 22)", () => {
  it("the example validates and the formula's objects are the inside's objects", () => {
    expect(errorsOf(scene())).toEqual([]);
    expect(warningsOf(scene())).toEqual([]);
    const model = engineOf(scene()).model;
    expect(model.inner("swap")).toEqual(["fee", "amount", "rate", "fee-result", "after", "after-result"]);
    expect(model.formulaSymbols).toEqual(["amount", "rate"]);
    expect(model.get("fee")?.type).toBe("formula line");
    expect(model.get("amount")?.type).toBe("formula term");
    expect(model.get("fee-result")?.hidden).toBe(true);
    expect(model.get("after")?.hidden).toBe(true);
    expect(model.index.containers("amount")).toEqual(["fee"]);
    expect(model.index.containers("fee")).toEqual(["swap"]);
  });

  it("the card is the size of the formula, not a placeholder", () => {
    const engine = engineOf(scene());
    const layout = computeGwLayout(engine.model, engine.machine, estimateMeasure);
    const open = layout.opens.get("swap");
    expect(open?.formula).not.toBeNull();
    expect(open?.inside.width).toBeCloseTo(open?.formula?.width ?? 0, 5);
    expect(open?.inside.height).toBeCloseTo(open?.formula?.height ?? 0, 5);
  });

  it("put and strike are lasting fields of the walk, applied to the formula's terms", () => {
    const engine = engineOf(scene());
    expect([...engine.state(2).lasting.formula.puts]).toEqual([]);
    expect(engine.state(3).lasting.formula.puts.get("amount")).toBe("1,000");
    expect(engine.state(4).lasting.formula.puts.get("rate")).toBe("0.3");
    expect(engine.state(5).lasting.formula.strikes.has("rate")).toBe(true);
    expect(engine.state(6).lasting.formula.strikes.has("rate")).toBe(true);
    expect(engine.state(1).lasting.formula).toBe(engine.state(0).lasting.formula);
  });

  it("the formula's objects are drawn only while the edge is open; hidden ones when shown", () => {
    const engine = engineOf(scene());
    expect(engine.state(0).drawn.has("fee")).toBe(false);
    expect(engine.state(1).drawn.has("fee")).toBe(true);
    expect(engine.state(1).drawn.has("fee-result")).toBe(false);
    expect(engine.state(4).drawn.has("fee-result")).toBe(true);
    expect(engine.state(4).drawn.has("after")).toBe(false);
    expect(engine.state(5).drawn.has("after")).toBe(true);
    expect(engine.state(5).drawn.has("after-result")).toBe(true);
    expect(engine.state(6).drawn.has("fee")).toBe(false);
  });

  it("the actions of put and strike come after the walk's own kinds, in the order put, strike", () => {
    const rows = (index: number) => listSteps(scene())[index]?.actions.map((a) => `${a.id} ${String(a.start)}+${String(a.duration)}`);
    expect(rows(3)).toContain("put:amount 0+800");
    expect(rows(3)).toContain("pulse:amount 0+300");
    expect(rows(5)).toContain("strike:rate 0+800");
    const kinds = engineOf(scene()).kinds;
    expect(kinds.get("put")).toBeGreaterThan(kinds.get("taint") ?? Infinity);
    expect(kinds.get("strike")).toBe((kinds.get("put") ?? -1) + 1);
  });

  it("the open edge draws the formula for real: the symbols, then the values put in", () => {
    const opened = shown(at(scene(), 2).root);
    expect(opened).toContain("a");
    expect(opened).toContain("r");
    expect(opened).not.toContain("1,000");
    const put = shown(at(scene(), 3).root);
    expect(put).toContain("1,000");
    expect(put).not.toContain("a");
    const result = shown(at(scene(), 4).root);
    expect(result).toContain("0.3");
    expect(result).toContain("3");
  });

  it("no placeholder card is drawn for a formula", () => {
    const r = at(scene(), 2);
    expect(r.root.textContent).not.toContain("drawn when the template is available");
    expect(r.root.querySelectorAll(".rv-gw-card").length).toBe(1);
  });

  it("a struck term has its stroke, a shown line has its text", () => {
    const r = at(scene(), 5);
    expect(opacityOf(r.root.querySelector("[data-id=\"rate\"] .rv-fm-stroke"))).toBe(1);
    expect(shown(r.root)).toContain("0.05");
    expect(shown(r.root)).toContain("0.5");
  });

  it("closed, nothing of the formula is drawn", () => {
    expect(shown(at(scene(), 0).root)).toEqual([]);
    expect(shown(at(scene(), 6).root)).toEqual([]);
  });

  it("the objects of the formula are in the camera: a focus, a pulse and a callout can name them", () => {
    const withCallout = clone(scene());
    (withCallout["steps"] as Json[])[3] = { ...((withCallout["steps"] as Json[])[3] as Json), callout: [{ at: "amount", text: "The amount." }] };
    expect(errorsOf(withCallout)).toEqual([]);
    const r = at(withCallout, 3);
    expect(r.root.querySelectorAll(".rv-note-text").length).toBeGreaterThan(0);
  });
});

describe("graph-walk: the checks of a formula inside", () => {
  it("lines are required and are checked as in a formula scene", () => {
    const missing = scene();
    delete insideOf(missing)["lines"];
    expect(errorsOf(missing).join("\n")).toContain("The inside of \"swap\" has no \"lines\".");
    const both = scene();
    ((insideOf(both)["lines"] as Json[])[0] as Json)["terms"] = [{ text: "1", sym: "x" }];
    expect(errorsOf(both).join("\n")).toContain("edges[0].inside.lines[0].terms[0]: This term has both \"text\" and \"sym\".");
    const five = scene();
    insideOf(five)["lines"] = ["a", "b", "c", "d", "e"].map((id) => ({ id, terms: ["1"] }));
    expect(errorsOf(five).join("\n")).toContain("A formula has one to four lines; this one has 5.");
  });

  it("illustrative belongs to the scene, not to the inside", () => {
    const wrong = scene();
    insideOf(wrong)["illustrative"] = true;
    const errors = errorsOf(wrong).join("\n");
    expect(errors).toContain("edges[0].inside.illustrative: \"illustrative\" belongs to the whole scene, not to a panel. Move it to the top level of the scene.");
    expect(errors).not.toContain("has no field \"illustrative\"");
  });

  it("an inside of two lines is recommended: three warn", () => {
    const three = scene();
    insideOf(three)["lines"] = ["a", "b", "c"].map((id) => ({ id, terms: ["1"] }));
    expect(warningsOf(three).join("\n")).toContain("3 lines; up to 2 reads best.");
  });

  it("put and strike name the formula's terms", () => {
    const bad = clone(scene());
    (bad["steps"] as Json[])[3] = { say: "x", put: { "fee-result": 1 }, strike: { fee: true } };
    const errors = errorsOf(bad).join("\n");
    expect(errors).toContain("\"put\" names \"fee-result\", which is a group, not a symbol.");
    expect(errors).toContain("\"strike\" names \"fee\", a line.");
    const unknown = clone(scene());
    (unknown["steps"] as Json[])[3] = { say: "x", put: { amunt: 1 } };
    expect(errorsOf(unknown).join("\n")).toContain("Did you mean \"amount\"?");
  });

  it("the two warnings of the formula contract hold inside: a unit never drawn, a put that changes nothing", () => {
    const unitless = clone(scene());
    delete ((unitless["steps"] as Json[])[3] as Json)["put"];
    expect(warningsOf(unitless).join("\n")).toContain("Symbol \"amount\" has a unit but no step puts a value in it, so the unit is never drawn.");
    const again = clone(scene());
    (again["steps"] as Json[])[4] = { say: "x", put: { rate: 0.3, amount: "1,000" }, show: ["fee-result"], focus: ["fee"] };
    expect(warningsOf(again).join("\n")).toContain("The \"put\" entry for \"amount\" changes nothing: it has that value here already.");
  });

  it("set on a term of the inside is refused with the message of the formula contract", () => {
    const bad = clone(scene());
    (bad["steps"] as Json[])[3] = { say: "x", set: { amount: { badge: "new" } } };
    const errors = errorsOf(bad).join("\n");
    expect(errors).toContain("A term takes no \"set\". Change a symbol's value with \"put\", strike it with \"strike\", or show and hide it.");
    expect(errors).not.toContain("to set.");
  });

  it("the ids of the formula are unique in the whole scene", () => {
    const duplicate = scene();
    ((duplicate["nodes"] as Json[])[1] as Json)["id"] = "rate";
    ((duplicate["edges"] as Json[])[0] as Json)["to"] = "rate";
    expect(errorsOf(duplicate).join("\n")).toContain("is already used at");
  });

  it("without a formula inside, put is not a step field of the scene", () => {
    const plain = scene();
    delete ((plain["edges"] as Json[])[0] as Json)["inside"];
    (plain["steps"] as Json[]).forEach((step) => {
      delete (step as Json)["put"];
      delete (step as Json)["strike"];
    });
    (plain["steps"] as Json[])[1] = { say: "x", put: { a: 1 } };
    expect(errorsOf(plain).join("\n")).toContain("No template of this scene has the step field \"put\".");
  });

  it("show and hide take the formula's lines and terms", () => {
    const hidden = clone(scene());
    (hidden["steps"] as Json[])[5] = { say: "x", hide: ["fee-result"] };
    expect(errorsOf(hidden)).toEqual([]);
  });
});
