import { describe, expect, it } from "vitest";
import { formulaEngine, plainScene, retryScene, windowScene, withStep } from "./formula-fixtures.js";

describe("formula: the model", () => {
  it("lines and terms are objects in the order of the scene: a line, then its terms in reading order, depth first", () => {
    const engine = formulaEngine(windowScene());
    expect([...engine.model.index.ids()]).toEqual(["cap", "tb", "cap-result", "base", "real", "base-result", "fix", "fix-result"]);
    expect(engine.model.lines).toEqual(["cap", "base", "fix"]);
    expect(engine.model.symbols).toEqual(["tb"]);
  });

  it("a fraction's numerator comes before its denominator, a group before the terms inside it", () => {
    const scene = plainScene([{ id: "cap", terms: [{ id: "frac", num: [{ id: "top", text: "1" }], den: [{ id: "bottom", terms: [{ id: "inner", text: "2" }] }] }] }]);
    const engine = formulaEngine(scene);
    expect([...engine.model.index.ids()]).toEqual(["cap", "frac", "top", "bottom", "inner"]);
    expect(engine.model.index.containers("top")).toEqual(["frac"]);
    expect(engine.model.index.containers("inner")).toEqual(["bottom"]);
    expect(engine.model.index.containers("frac")).toEqual(["cap"]);
  });

  it("a term without an id belongs to its line: the line does not list it", () => {
    const engine = formulaEngine(windowScene());
    expect(engine.model.topTerms("cap")).toEqual(["tb", "cap-result"]);
    expect(engine.model.topTerms("base")).toEqual(["real", "base-result"]);
  });
});

describe("formula: lasting fields (section 6)", () => {
  const engine = formulaEngine(windowScene());

  it("no symbol has a value and no term is struck before the first step", () => {
    const state = engine.state(-1);
    expect([...state.lasting.puts]).toEqual([]);
    expect([...state.lasting.strikes]).toEqual([]);
  });

  it("put lasts until a later put changes it or returns the symbol with null", () => {
    const scene = withStep({ put: { tb: null } }, 4);
    const e = formulaEngine(scene);
    expect(e.state(0).lasting.puts.get("tb")).toBeUndefined();
    expect(e.state(1).lasting.puts.get("tb")).toBe("2");
    expect(e.state(3).lasting.puts.get("tb")).toBe("2");
    expect(e.state(4).lasting.puts.has("tb")).toBe(false);
  });

  it("a number is written in its shortest form; a string exactly as written", () => {
    const put = (value: unknown) => formulaEngine(withStep({ put: { tb: value } }, 1)).state(1).lasting.puts.get("tb");
    expect(put(2)).toBe("2");
    expect(put(1.5)).toBe("1.5");
    expect(put(0.2)).toBe("0.2");
    expect(put(1e21)).toBe("1,000,000,000,000,000,000,000");
    expect(put("1.50")).toBe("1.50");
    expect(put("43,200")).toBe("43,200");
  });

  it("a number of four digits or more is drawn with commas, decimals are never grouped and a minus sign is U+2212", () => {
    const put = (value: unknown) => formulaEngine(withStep({ put: { tb: value } }, 1)).state(1).lasting.puts.get("tb");
    expect(put(999)).toBe("999");
    expect(put(1000)).toBe("1,000");
    expect(put(43200)).toBe("43,200");
    expect(put(1234.5678)).toBe("1,234.5678");
    expect(put(0.12345)).toBe("0.12345");
    expect(put(-5)).toBe("−5");
    expect(put(-1234567)).toBe("−1,234,567");
  });

  it("strike lasts until null, and a jump to a step shows the values and strokes of that step", () => {
    const e = formulaEngine(withStep({ strike: { tb: null } }, 4));
    expect(e.state(1).lasting.strikes.has("tb")).toBe(false);
    expect(e.state(2).lasting.strikes.has("tb")).toBe(true);
    expect(e.state(3).lasting.strikes.has("tb")).toBe(true);
    expect(e.state(4).lasting.strikes.has("tb")).toBe(false);
    expect(e.state(3).lasting.puts.get("tb")).toBe("2");
  });

  it("put and strike may name terms that are not visible", () => {
    const e = formulaEngine(withStep({ strike: { "base-result": true } }, 1));
    expect(e.state(1).drawn.has("base-result")).toBe(false);
    expect(e.state(1).lasting.strikes.has("base-result")).toBe(true);
    expect(e.state(3).drawn.has("base-result")).toBe(true);
  });

  it("a state does not change the one before it", () => {
    const first = engine.state(1).lasting.puts;
    engine.state(2);
    expect([...first]).toEqual([["tb", "2"]]);
    expect(engine.state(0).lasting.strikes).not.toBe(engine.state(2).lasting.strikes);
  });
});

describe("formula: visibility and focus (section 7)", () => {
  const engine = formulaEngine(windowScene());

  it("a hidden term keeps its id and is drawn only when shown; a term in a hidden line is not drawn", () => {
    expect(engine.state(0).drawn.has("cap")).toBe(true);
    expect(engine.state(0).drawn.has("tb")).toBe(true);
    expect(engine.state(0).drawn.has("cap-result")).toBe(false);
    expect(engine.state(1).drawn.has("cap-result")).toBe(true);
    expect(engine.state(1).drawn.has("base")).toBe(false);
    expect(engine.state(1).drawn.has("real")).toBe(false);
    expect(engine.state(2).drawn.has("base")).toBe(true);
    expect(engine.state(2).drawn.has("real")).toBe(true);
    expect(engine.state(2).drawn.has("base-result")).toBe(false);
  });

  it("a listed line keeps all its terms bright; a listed term lights its line", () => {
    const state = engine.state(0);
    expect(state.emphasis.get("cap")).toBe("focused");
    expect(state.emphasis.get("tb")).toBe("focused");
    expect(state.emphasis.get("cap-result")).toBe("focused");
    const strike = engine.state(2);
    expect(strike.emphasis.get("base")).toBe("focused");
    expect(strike.emphasis.get("real")).toBe("focused");
    expect(strike.emphasis.get("tb")).toBe("focused");
    expect(strike.emphasis.get("cap")).toBe("focused");
    expect(strike.emphasis.get("cap-result")).toBe("dimmed");
  });

  it("step 3 of the retry budget focuses two objects of two lines and dims the rest", () => {
    const retry = formulaEngine(retryScene());
    const state = retry.state(4);
    expect(state.emphasis.get("over")).toBe("focused");
    expect(state.emphasis.get("six-result")).toBe("focused");
    expect(state.emphasis.get("six")).toBe("focused");
    expect(state.emphasis.get("wait")).toBe("dimmed");
    expect(state.emphasis.get("d")).toBe("dimmed");
  });

  it("a line takes a badge and a label with set, a term takes nothing", () => {
    const e = formulaEngine(withStep({ set: { cap: { badge: "wrong", label: "the old cap" } } }, 1));
    expect(e.state(1).objects.get("cap")?.badge).toBe("wrong");
    expect(e.state(1).objects.get("cap")?.label).toBe("the old cap");
    expect(e.state(0).objects.get("cap")?.label).toBe("the cap");
  });

  it("a mark on a term is a mark like any other", () => {
    const e = formulaEngine(withStep({ mark: { tb: "changed", fix: "none" } }, 1));
    expect(e.state(1).objects.get("tb")?.mark).toBe("changed");
    expect(e.state(1).objects.get("fix")?.mark).toBeNull();
    expect(e.state(0).objects.get("fix")?.mark).toBe("added");
  });
});
