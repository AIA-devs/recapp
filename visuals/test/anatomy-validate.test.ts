import { describe, expect, it } from "vitest";
import { example, exampleNames, type Json } from "./helpers.js";
import { edited, errorsOf, invoiceScene, poolScene, result, warningsOf, withStep } from "./anatomy-fixtures.js";

const has = (list: string[], pattern: RegExp) => expect(list.some((line) => pattern.test(line)), `${String(pattern)} in\n${list.join("\n")}`).toBe(true);

describe("anatomy: the examples", () => {
  for (const name of exampleNames().filter((entry) => entry.startsWith("anatomy-"))) {
    it(`${name} is valid and has no warnings`, () => {
      expect(result(example(name)).errors).toEqual([]);
      expect(result(example(name)).warnings).toEqual([]);
    });
  }

  it("the ids of a scene are unique across the whole, parts, rule, terms, readouts, decision and ghosts", () => {
    has(errorsOf(edited(poolScene(), (s) => ((s["stored"] as Json)["id"] = "a"))), /already used at/);
  });
});

describe("anatomy: content (section 14)", () => {
  it("needs a whole, with no hidden on it", () => {
    has(errorsOf(edited(poolScene(), (s) => delete s["whole"])), /An anatomy needs a "whole"\./);
    has(errorsOf(edited(poolScene(), (s) => ((s["whole"] as Json)["hidden"] = true))), /whole.*always drawn/);
  });

  it("has one to four parts", () => {
    has(errorsOf(edited(poolScene(), (s) => (s["parts"] = []))), /one to four parts; this one has 0/);
    const five = edited(poolScene(), (s) => (s["parts"] = ["a", "b", "c", "d", "e"].map((id) => ({ id, label: id }))));
    has(errorsOf(five), /one to four parts; this one has 5\./);
    const four = edited(poolScene(), (s) => {
      s["parts"] = ["a", "b", "c", "d"].map((id) => ({ id, label: id, value: "1" }));
      s["rule"] = undefined;
      s["ghosts"] = [];
      s["steps"] = [{ say: "x" }];
    });
    expect(result(four).errors).toEqual([]);
    has(warningsOf(four), /4 parts; up to 3 reads best/);
  });

  it("a figure is a finite number or a short text", () => {
    has(errorsOf(edited(poolScene(), (s) => (((s["parts"] as Json[])[1] as Json)["price"] = ""))), /Part "b" has an empty "price"\./);
    has(errorsOf(edited(poolScene(), (s) => (((s["parts"] as Json[])[1] as Json)["price"] = "x".repeat(21)))), /"price" of 21 characters; the limit is 20/);
    has(warningsOf(edited(poolScene(), (s) => (((s["parts"] as Json[])[1] as Json)["price"] = "x".repeat(13)))), /13 characters; up to 12 reads best/);
    expect(result(edited(poolScene(), (s) => (((s["parts"] as Json[])[1] as Json)["price"] = 3.5))).errors).toEqual([]);
  });

  it("an unknown field is refused with the fields that are allowed", () => {
    has(errorsOf(edited(poolScene(), (s) => (((s["parts"] as Json[])[1] as Json)["cost"] = "1"))), /Unknown field "cost"/);
  });

  it("a threshold needs a total and a known op", () => {
    has(errorsOf(edited(poolScene(), (s) => delete s["total"])), /"floor" needs a "total" to check\./);
    has(errorsOf(edited(poolScene(), (s) => ((s["threshold"] as Json)["op"] = "=>"))), /Unknown "op" "=>"\./);
  });

  it("two outcomes with one id are refused", () => {
    has(errorsOf(edited(poolScene(), (s) => (((s["decision"] as Json)["outcomes"] as Json[])[1] = { id: "skip", label: "again" }))), /two outcomes "skip"/);
  });

  it("a ghost starts hidden, stands beside a part, the total or the decision, and has no change or ref", () => {
    has(errorsOf(edited(poolScene(), (s) => (((s["ghosts"] as Json[])[0] as Json)["hidden"] = false))), /not hidden at the start/);
    has(errorsOf(edited(poolScene(), (s) => (((s["ghosts"] as Json[])[0] as Json)["of"] = "rule"))), /Ghost "zero" stands beside "rule"/);
    has(errorsOf(edited(poolScene(), (s) => (((s["ghosts"] as Json[])[0] as Json)["of"] = "nothing"))), /No object with id "nothing"/);
    has(errorsOf(edited(poolScene(), (s) => (((s["ghosts"] as Json[])[0] as Json)["change"] = "added"))), /A ghost has no "change"/);
    has(errorsOf(edited(poolScene(), (s) => (((s["ghosts"] as Json[])[0] as Json)["ref"] = [{ file: "a.ts" }]))), /A ghost has no "ref"/);
    has(errorsOf(edited(poolScene(), (s) => ((s["ghosts"] as Json[]).push({ id: "two", of: "decision", label: "x", hidden: true })))), /both stand beside "decision"/);
  });

  it("a ghost that is never shown, or never hidden, gets a warning", () => {
    has(warningsOf(withStep(5, { show: undefined, focus: ["decision"] })), /never shown/);
    has(warningsOf(withStep(6, { hide: undefined })), /never hidden again/);
  });
});

describe("anatomy: the rule (formula section 14)", () => {
  const withTerms = (terms: unknown[]) => edited(poolScene(), (s) => (((s["rule"] as Json)["terms"] = terms)));

  it("a term has exactly one form", () => {
    has(errorsOf(withTerms([{ id: "t", text: "1", sym: "x" }])), /has both "text" and "sym"/);
    has(errorsOf(withTerms([{ id: "t" }])), /none of "text"/);
    has(errorsOf(withTerms([{ num: [{ text: "1" }] }])), /has "num" but no "den"/);
    has(errorsOf(withTerms([{ den: [{ text: "1" }] }])), /has "den" but no "num"/);
  });

  it("a field on a form that does not take it is refused", () => {
    has(errorsOf(withTerms([{ num: [{ text: "1" }], den: [{ text: "2" }], unit: "s" }])), /A fraction has no "unit"/);
    has(errorsOf(withTerms([{ text: "1", paren: true }])), /A text has no "paren"/);
  });

  it("hidden, note and the like need an id", () => {
    has(errorsOf(withTerms([{ sym: "x", hidden: true }])), /has "hidden" but no "id"/);
  });

  it("an empty string and an empty list of terms are refused", () => {
    has(errorsOf(withTerms([{ sym: "L" }, ""])), /is an empty string/);
    has(errorsOf(withTerms([])), /terms/);
  });

  it("nesting deeper than three levels is refused", () => {
    const deep = { terms: [{ terms: [{ terms: [{ terms: [{ text: "1" }] }] }] }] };
    has(errorsOf(withTerms([deep])), /nests fractions and groups 4 levels deep/);
  });

  it("the rule has no result term: the result is the total", () => {
    has(errorsOf(withTerms([{ text: "1", result: true }])), /A rule has no "result" term\./);
  });

  it("a term count over 16 is refused and over 10 warned", () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => (i % 2 === 0 ? { text: String(i) } : "+"));
    has(errorsOf(withTerms(many(17))), /17 .*the limit is 16/);
    has(warningsOf(withTerms(many(11))), /11 .*up to 10 reads best/);
  });

  it("figure stands for a symbol that names a figure, stored or total", () => {
    has(errorsOf(withTerms([{ id: "x", text: "1", figure: "a.value" }])), /cannot stand for a figure/);
    has(errorsOf(withTerms([{ id: "x", sym: "V", figure: "a.cost" }])), /No figure, "stored" or "total" with id "a.cost"/);
    has(errorsOf(withTerms([{ id: "x", sym: "V", figure: "floor" }])), /No figure, "stored" or "total"/);
    expect(result(withTerms([{ id: "x", sym: "V", figure: "total" }])).errors).toEqual([]);
  });
});

describe("anatomy: steps (section 14)", () => {
  it("figures: an id that names nothing, a part, or a bad value", () => {
    has(errorsOf(withStep(1, { figures: { "b.cost": "1" } })), /No figure or readout with id "b\.cost"\./);
    has(errorsOf(withStep(1, { figures: { b: "1" } })), /"b" is a part\. "figures" takes figure ids and readout ids\./);
    has(errorsOf(withStep(1, { figures: { rule: "1" } })), /"rule" is a rule/);
    has(errorsOf(withStep(1, { figures: { "b.price": "" } })), /gives "b\.price" an empty text/);
    has(errorsOf(withStep(1, { figures: { "b.price": "x".repeat(21) } })), /limit is 20/);
    expect(result(withStep(1, { figures: { "b.price": "$1", total: 5, floor: "$60" } })).errors).toEqual([]);
  });

  it("figures: more than 16 entries are refused and more than 4 warned", () => {
    const entries = (n: number) => Object.fromEntries(["a", "b"].flatMap((p) => ["amount", "price", "value"].map((f) => `${p}.${f}`)).concat(["stored", "total", "floor"]).slice(0, n).map((id) => [id, "1"]));
    has(warningsOf(withStep(1, { figures: entries(5) })), /5 entries in "figures"; up to 4/);
  });

  it("evaluate names the rule and takes true or null", () => {
    has(errorsOf(withStep(3, { evaluate: { total: true } })), /"evaluate" names "total", which is not a rule\./);
    has(errorsOf(withStep(3, { evaluate: { rule: false } })), /"evaluate" takes true or null/);
    has(errorsOf(withStep(3, { evaluate: { nothing: true } })), /No rule with id "nothing"/);
  });

  it("decide names the decision and one of its outcomes", () => {
    has(errorsOf(withStep(4, { decide: { decision: "keep" } })), /Decision "decision" has no outcome "keep"\. Outcomes: skip, write\./);
    has(errorsOf(withStep(4, { decide: { rule: "skip" } })), /"decide" names "rule", which is not a decision/);
  });

  it("set takes the statuses of the object's type: a threshold only idle, ok, error and off", () => {
    has(errorsOf(withStep(4, { set: { floor: { status: "active" } } })), /cannot have the status "active"/);
    has(errorsOf(withStep(4, { set: { "b.price": { badge: "x" } } })), /has no "badge" to set/);
    has(errorsOf(withStep(4, { mark: { zero: "added" } })), /ghost/);
  });

  it("show and hide take parts, the rule, readouts, the decision, terms and ghosts, not the whole or a figure", () => {
    has(errorsOf(withStep(4, { show: ["pool"] })), /which "show" does not take/);
    has(errorsOf(withStep(4, { hide: ["b.price"] })), /which "hide" does not take/);
  });

  it("warns on a threshold status that two numbers contradict", () => {
    const scene = edited(poolScene(), (s) => {
      ((s["total"] as Json)["value"] = 30);
      ((s["threshold"] as Json)["value"] = 50);
      ((s["steps"] as Json[])[4] as Json)["set"] = { floor: { status: "ok" } };
    });
    has(warningsOf(scene), /Threshold "floor" is ok at step 5, but the total 30 is not ≥ 50/);
  });

  it("warns when no step evaluates a rule that has figure terms", () => {
    const scene = edited(poolScene(), (s) => ((s["steps"] as Json[]) = [{ say: "x" }]));
    has(warningsOf(scene), /No step evaluates "rule", so its figures are never put in/);
  });

  it("warns when an evaluated rule shows a figure that has no text", () => {
    const scene = edited(poolScene(), (s) => (((s["parts"] as Json[])[1] as Json)["value"] = undefined));
    has(warningsOf(scene), /the evaluated rule shows — for "b\.value", which has no text/);
  });

  it("warns when a step evaluates and decides at once", () => {
    has(warningsOf(withStep(3, { decide: { decision: "skip" } })), /evaluates "rule" and decides "decision" at once/);
  });

  it("warns on a figures entry that changes nothing", () => {
    has(warningsOf(withStep(1, { figures: { "a.price": "$612" } })), /"figures" entry for "a\.price" changes nothing/);
  });

  it("warns when the picture is over the recommended size", () => {
    const wide = edited(invoiceScene(), (s) => {
      for (const part of s["parts"] as Json[]) part["label"] = "A very long label of a part that is wide";
      (s["parts"] as Json[]).push({ id: "extra", label: "Another long label for one more part", amount: "1", price: "2", value: "3" });
    });
    has(warningsOf(wide), /At "all" the picture would be \d+ label sizes wide/);
  });
});
