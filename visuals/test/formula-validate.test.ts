import { describe, expect, it } from "vitest";
import { validateScene } from "../src/scenes.js";
import { clone, type Json } from "./helpers.js";
import { errorsOf, plainScene, retryScene, termsScene, warningsOf, windowScene, withStep } from "./formula-fixtures.js";

function lineOf(id: string): Json {
  return { id, terms: [{ sym: "W" }, "=", { text: "1" }] };
}

function errorAt(input: unknown, path: string): string {
  const found = errorsOf(input).find((line) => line.startsWith(`${path}:`));
  if (found === undefined) throw new Error(`No error at ${path}: ${JSON.stringify(errorsOf(input), null, 1)}`);
  return found;
}

describe("formula: the examples", () => {
  it("both validate without a warning", () => {
    expect(validateScene(windowScene()).ok).toBe(true);
    expect(warningsOf(windowScene())).toEqual([]);
    expect(validateScene(retryScene()).ok).toBe(true);
    expect(warningsOf(retryScene())).toEqual([]);
  });

  it("a string is drawn as written: TeX is not parsed and is not an error", () => {
    const scene = termsScene([{ sym: "W" }, "=", "t_{block}"]);
    expect(validateScene(scene).ok).toBe(true);
  });
});

describe("formula: lines and terms (section 14)", () => {
  it("no lines, or more than four", () => {
    const five = plainScene(["a", "b", "c", "d", "e"].map(lineOf));
    expect(errorAt(five, "lines")).toContain("A formula has one to four lines; this one has 5.");
    expect(errorAt(five, "lines")).toContain("put a second derivation into its own scene");
    expect(errorAt(plainScene([]), "lines")).toContain("this one has 0.");
    expect(validateScene(plainScene(["a", "b", "c", "d"].map(lineOf))).ok).toBe(true);
    expect(warningsOf(plainScene(["a", "b", "c", "d"].map(lineOf)))).toContain("lines: 4 lines; up to 3 reads best.");
  });

  it("an empty terms, num or den", () => {
    expect(errorAt(termsScene([]), "lines[0].terms")).toContain("Line \"cap\" has no terms.");
    const num = termsScene([{ num: [], den: [{ sym: "t" }] }]);
    expect(errorAt(num, "lines[0].terms[0].num")).toContain("The \"num\" of this fraction is empty.");
    const group = termsScene([{ terms: [] }]);
    expect(errorAt(group, "lines[0].terms[0].terms")).toContain("The \"terms\" of this group is empty.");
  });

  it("an object term with none or more than one of text, sym, num and den, terms", () => {
    expect(errorAt(termsScene([{ text: "1", sym: "W" }]), "lines[0].terms[0]")).toContain("has both \"text\" and \"sym\"");
    expect(errorAt(termsScene([{ text: "1", terms: ["2"] }]), "lines[0].terms[0]")).toContain("has both \"text\" and \"terms\"");
    expect(errorAt(termsScene([{ unit: "s" }]), "lines[0].terms[0]")).toContain("has none of");
    expect(errorAt(termsScene([{ unit: "s" }]), "lines[0].terms[0]")).toContain("A term is one of { \"text\" }, { \"sym\" }, { \"num\", \"den\" } or { \"terms\" }.");
  });

  it("num without den, or the reverse", () => {
    expect(errorAt(termsScene([{ num: ["1"] }]), "lines[0].terms[0]")).toContain("has \"num\" but no \"den\"");
    expect(errorAt(termsScene([{ den: ["1"] }]), "lines[0].terms[0]")).toContain("has \"den\" but no \"num\"");
    expect(errorAt(termsScene([{ num: ["1"] }]), "lines[0].terms[0]")).toContain("{ \"num\": [ … ], \"den\": [ … ] }");
  });

  it("a field on a form that does not take it", () => {
    expect(errorAt(termsScene([{ num: ["1"], den: ["2"], unit: "s" }]), "lines[0].terms[0].unit")).toContain("A fraction has no \"unit\".");
    expect(errorAt(termsScene([{ num: ["1"], den: ["2"], unit: "s" }]), "lines[0].terms[0].unit")).toContain("inside the fraction");
    expect(errorAt(termsScene([{ terms: ["1"], sub: "x" }]), "lines[0].terms[0].sub")).toContain("A group has no \"sub\".");
    expect(errorAt(termsScene([{ text: "1", paren: true }]), "lines[0].terms[0].paren")).toContain("A text has no \"paren\".");
    expect(errorAt(termsScene([{ sym: "x", paren: true }]), "lines[0].terms[0].paren")).toContain("A symbol has no \"paren\".");
    expect(errorAt(termsScene([{ num: ["1"], den: ["2"], result: true }]), "lines[0].terms[0].result")).toContain("A fraction has no \"result\".");
  });

  it("hidden, note, ref, data or change on a term without an id", () => {
    expect(errorAt(termsScene([{ text: "1", hidden: true }]), "lines[0].terms[0].hidden")).toContain("is hidden but has no \"id\"");
    expect(errorAt(termsScene([{ text: "1", hidden: true }]), "lines[0].terms[0].hidden")).toContain("Give it an id");
    expect(errorAt(termsScene([{ text: "1", note: "n" }]), "lines[0].terms[0].note")).toContain("has \"note\" but no \"id\"");
    expect(errorAt(termsScene([{ text: "1", change: "added" }]), "lines[0].terms[0].change")).toContain("has \"change\" but no \"id\"");
    expect(validateScene(termsScene([{ id: "one", text: "1", hidden: true, note: "n" }])).ok).toBe(true);
  });

  it("an empty string term", () => {
    expect(errorAt(termsScene([{ sym: "W" }, ""]), "lines[0].terms[1]")).toContain("is an empty string");
  });

  it("nesting deeper than three levels is an error, deeper than two a warning", () => {
    const deep = (n: number): unknown => (n === 0 ? { text: "1" } : { terms: [deep(n - 1)] });
    const four = termsScene([deep(4)]);
    expect(errorAt(four, "lines[0].terms")).toContain("Line \"cap\" nests fractions and groups 4 levels deep.");
    const three = termsScene([deep(3)]);
    expect(validateScene(three).ok).toBe(true);
    expect(warningsOf(three).join("\n")).toContain("nests fractions and groups 3 levels deep; up to 2 reads best");
    expect(warningsOf(termsScene([deep(2)])).join("\n")).not.toContain("levels deep");
  });

  it("two result terms in one line", () => {
    const two = termsScene([{ sym: "W" }, { id: "a", terms: ["=", "1"], result: true }, { id: "b", terms: ["=", "2"], result: true }]);
    expect(errorAt(two, "lines[0].terms[2]")).toContain("Line \"cap\" has two results: \"a\" and \"b\".");
    const nested = termsScene([{ id: "a", terms: ["=", "1"], result: true }, { terms: [{ text: "2", result: true }] }]);
    expect(errorAt(nested, "lines[0].terms[1].terms[0]")).toContain("has two results: \"a\" and the term at lines[0].terms[1].terms[0]");
  });

  it("the number of terms in a line counts every level and the strings", () => {
    const strings = (n: number): string[] => Array.from({ length: n }, (_, i) => (i % 2 === 0 ? "1" : "+"));
    expect(warningsOf(termsScene(strings(13)))).toContain("lines[0].terms: 13 terms in line \"cap\", strings included; up to 12 reads best.");
    expect(errorAt(termsScene(strings(25)), "lines[0].terms")).toContain("25 terms in line \"cap\", strings included; the limit is 24.");
    expect(warningsOf(termsScene([{ terms: strings(12) }])).join("\n")).toContain("13 terms");
  });

  it("an id is unique across lines and terms", () => {
    const scene = plainScene([{ id: "cap", terms: [{ sym: "W" }, { id: "base", text: "1" }] }, { id: "base", terms: ["2"] }]);
    expect(errorAt(scene, "lines[1].id")).toContain("The id \"base\" is already used at lines[0].terms[1]");
  });

  it("an unknown align", () => {
    const scene = termsScene(["1"]);
    scene["align"] = "centre";
    expect(errorAt(scene, "align")).toContain("Unknown align \"centre\".");
  });

  it("long texts, subscripts, units and labels warn before they fail", () => {
    const warnings = warningsOf(termsScene([{ text: "a-long-number", sub: "subscript", unit: "kilobytes" }]));
    expect(warnings.join("\n")).toContain("The text is 13 characters long; up to 12 reads best.");
    expect(warnings.join("\n")).toContain("The subscript is 9 characters long; up to 8 reads best.");
    expect(warnings.join("\n")).toContain("The unit is 9 characters long; up to 6 reads best.");
    const label = plainScene([{ id: "a", label: "an awfully long caption", terms: ["1"] }]);
    expect(warningsOf(label).join("\n")).toContain("The label is 23 characters long; up to 16 reads best.");
  });
});

describe("formula: put and strike (section 14)", () => {
  it("put names a term that is not a symbol", () => {
    const scene = withStep({ put: { "cap-result": 1 } }, 1);
    expect(errorAt(scene, "steps[1].put[\"cap-result\"]")).toContain("\"put\" names \"cap-result\", which is a group, not a symbol.");
    expect(errorAt(scene, "steps[1].put[\"cap-result\"]")).toContain("To show a hidden term, use \"show\".");
    expect(errorAt(withStep({ put: { cap: 1 } }, 1), "steps[1].put.cap")).toContain("which is a line, not a symbol");
    expect(errorAt(withStep({ put: { real: 1 } }, 1), "steps[1].put.real")).toContain("which is a text, not a symbol");
  });

  it("put names no term", () => {
    const scene = withStep({ put: { tblock: 2 } }, 1);
    expect(errorAt(scene, "steps[1].put.tblock")).toContain("No term with id \"tblock\".");
    expect(errorAt(scene, "steps[1].put.tblock")).toContain("Did you mean \"tb\"? Symbols: tb.");
  });

  it("a put value that is not a finite number, a string of 1 to 24 characters, or null", () => {
    for (const bad of [true, "", "x".repeat(25), { a: 1 }, [1]]) {
      expect(errorAt(withStep({ put: { tb: bad } }, 1), "steps[1].put.tb")).toContain("\"put.tb\" must be a number, a short string or null.");
    }
    expect(errorAt(withStep({ put: { tb: true } }, 1), "steps[1].put.tb")).toContain("Write 2, or \"2\" for exactly that text.");
    for (const good of [2, 0.5, -1, "2", "43,200", null]) expect(validateScene(withStep({ put: { tb: good } }, 1)).ok).toBe(true);
  });

  it("a strike value other than true or null; a strike that names nothing, or a line", () => {
    for (const bad of [false, 1, "yes"]) expect(errorAt(withStep({ strike: { tb: bad } }, 2), "steps[2].strike.tb")).toContain("\"strike.tb\" must be true or null.");
    expect(errorAt(withStep({ strike: { tb: false } }, 2), "steps[2].strike.tb")).toContain("Write true to strike the term, null to remove the stroke.");
    expect(errorAt(withStep({ strike: { nope: true } }, 2), "steps[2].strike.nope")).toContain("No term with id \"nope\".");
    expect(errorAt(withStep({ strike: { base: true } }, 2), "steps[2].strike.base")).toContain("\"strike\" names \"base\", a line.");
    expect(validateScene(withStep({ strike: { "cap-result": true, tb: null } }, 3)).ok).toBe(true);
  });

  it("set with any key on a term", () => {
    const scene = withStep({ set: { tb: { badge: "x" } } }, 1);
    expect(errorAt(scene, "steps[1].set.tb")).toContain("A term takes no \"set\".");
    expect(errorAt(scene, "steps[1].set.tb")).toContain("Change a symbol's value with \"put\"");
    expect(validateScene(withStep({ set: { cap: { badge: "x", label: "y" } } }, 1)).ok).toBe(true);
    expect(errorAt(withStep({ set: { cap: { status: "ok" } } }, 1), "steps[1].set.cap.status")).toContain("A line has no \"status\" to set.");
  });

  it("entries in put and in strike above the limits", () => {
    const many = (n: number): Record<string, number> => Object.fromEntries(Array.from({ length: n }, (_, i) => [`k${String(i)}`, i]));
    expect(errorAt(withStep({ put: many(13) }, 1), "steps[1].put")).toContain("13 entries in \"put\"; the limit is 12.");
    expect(errorAt(withStep({ strike: Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`k${String(i)}`, true])) }, 1), "steps[1].strike")).toContain("9 entries in \"strike\"; the limit is 8.");
    expect(warningsOf(withStep({ put: { tb: 1 } }, 1)).join("\n")).not.toContain("entries in");
  });

  it("show, hide, focus and mark name terms like any object", () => {
    expect(errorAt(withStep({ show: ["tb", "nope"] }, 1), "steps[1].show[1]")).toContain("No object with id \"nope\".");
    expect(validateScene(withStep({ mark: { tb: "changed" } }, 1)).ok).toBe(true);
    expect(errorAt(withStep({ focus: ["fix"] }, 1), "steps[1].focus[0]")).toContain("\"fix\" is not visible at this step");
  });
});

describe("formula: warnings", () => {
  it("a put or a strike entry that changes nothing", () => {
    const scene = withStep({ put: { tb: 2 } }, 2);
    expect(warningsOf(scene).join("\n")).toContain("The \"put\" entry for \"tb\" changes nothing: it has that value here already.");
    const again = withStep({ strike: { tb: true } }, 3, withStep({ strike: { tb: true } }, 2));
    expect(warningsOf(again).join("\n")).toContain("The \"strike\" entry for \"tb\" changes nothing: it is struck here already.");
    const none = withStep({ strike: { tb: null } }, 1);
    expect(warningsOf(none).join("\n")).toContain("changes nothing: it is not struck here already.");
    const clear = withStep({ put: { tb: null } }, 3);
    expect(warningsOf(clear)).toEqual([]);
  });

  it("a symbol with a unit that no step gives a value", () => {
    const scene = clone(windowScene());
    (scene["steps"] as Json[])[1] = { ...((scene["steps"] as Json[])[1] as Json), put: undefined };
    delete ((scene["steps"] as Json[])[1] as Json)["put"];
    expect(warningsOf(scene).join("\n")).toContain("Symbol \"tb\" has a unit but no step puts a value in it, so the unit is never drawn.");
    const anonymous = termsScene([{ sym: "x", unit: "s" }]);
    expect(warningsOf(anonymous).join("\n")).toContain("Symbol \"x\" has a unit but no step puts a value in it");
  });

  it("the size at \"all\" over the recommended limit", () => {
    const wide = termsScene([{ sym: "W" }, "=", ...Array.from({ length: 10 }, () => ({ text: "1234567890", unit: "blocks" }))]);
    expect(warningsOf(wide).join("\n")).toContain("label sizes wide (the budget is 110)");
  });
});
