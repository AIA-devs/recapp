import { describe, expect, it, vi } from "vitest";
import { jsonKey } from "../src/core/json-key.js";
import { mountWithHost, validateVisual, type Visual } from "../src/delivery.js";
import { clone, example, type Json } from "./helpers.js";
import { FakeHost, picture } from "./host.js";
vi.setConfig({ testTimeout: 60000 });

function visualOf(scene: Json): Visual {
  const { template, steps, version: _version, ...data } = clone(scene);
  return { template: template as string, data, steps: steps as unknown[] };
}

describe("a key for plain JSON", () => {
  it("is the JSON text of plain data", () => {
    expect(jsonKey({ a: [1, "x", true, null, { b: 2 }] })).toBe('{"a":[1,"x",true,null,{"b":2}]}');
    expect(jsonKey(Object.assign(Object.create(null) as object, { a: 1 }))).toBe('{"a":1}');
  });

  it("is null for anything JSON would change or drop", () => {
    for (const value of [{ a: undefined }, { a: Number.NaN }, { a: Infinity }, { a: -0 }, { a: () => 1 }, { a: new Date(0) }, { a: new Map() }, Object.assign(new Array<number>(3), { 0: 1, 2: 3 }), { a: 1n }, { a: Symbol("s") }]) {
      expect(jsonKey(value)).toBeNull();
    }
    const loop: Record<string, unknown> = {};
    loop["self"] = loop;
    expect(jsonKey(loop)).toBeNull();
  });

  it("accepts the same object twice when it is not a loop", () => {
    const shared = { x: 1 };
    expect(jsonKey({ a: shared, b: shared })).toBe('{"a":{"x":1},"b":{"x":1}}');
  });
});

describe("a visual is checked once while it does not change", () => {
  it("gives the same result again, as a copy the host may change", () => {
    const visual = visualOf(example("flow-order-emails"));
    const first = validateVisual(visual);
    const second = validateVisual(visual);
    expect(second).toEqual(first);
    if (!first.ok || !second.ok) throw new Error("expected a valid visual");
    expect(second.value).not.toBe(first.value);
    (second.value as unknown as Record<string, unknown>)["title"] = "changed";
    const third = validateVisual(visual);
    expect(third.ok && (third.value as unknown as Record<string, unknown>)["title"]).toBe(first.ok && (first.value as unknown as Record<string, unknown>)["title"]);
  });

  it("checks again after the visual changed, and refuses it with the same errors as a fresh copy", () => {
    const visual = visualOf(example("flow-order-emails"));
    expect(validateVisual(visual).ok).toBe(true);
    (visual.data as Record<string, unknown>)["nodes"] = "none";
    const changed = validateVisual(visual);
    expect(changed.ok).toBe(false);
    expect(changed).toEqual(validateVisual(clone(visual as unknown as Json)));
    const host = new FakeHost(1280, 720);
    expect(() => mountWithHost(host, host.container(), visual, { theme: "light" })).toThrow();
  });

  it("refuses an invalid visual the second time with the same errors", () => {
    const visual = { template: "flow", data: { title: 3 }, steps: [] };
    const first = validateVisual(visual);
    expect(first.ok).toBe(false);
    expect(validateVisual(visual)).toEqual(first);
  });

  it("draws the same picture when mounted after validateVisual", () => {
    const draw = (visual: Visual) => {
      const host = new FakeHost(1280, 720);
      const container = host.container();
      mountWithHost(host, container, visual, { theme: "light" });
      host.frame();
      return picture(container.querySelector("svg")!);
    };
    const plain = draw(visualOf(example("flow-order-emails")));
    const visual = visualOf(example("flow-order-emails"));
    validateVisual(visual);
    expect(draw(visual)).toBe(plain);
  }, 30000);
});

