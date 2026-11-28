import { describe, expect, it } from "vitest";
import type { FontSpec, Measure } from "../src/core/template.js";
import { TEXT } from "../src/render/fonts.js";
import { drawnMeasure, widthStore } from "../src/render/measure.js";

function fakeDoc(length: (text: string, style: string | null) => number) {
  const calls: string[] = [];
  const texts: { style: string | null }[] = [];
  const svg = { isConnected: true, setAttribute() {}, appendChild() {} };
  const doc = {
    createElementNS(_ns: string, tag: string) {
      if (tag === "svg") return svg;
      const text = {
        textContent: "",
        style: null as string | null,
        setAttribute(name: string, value: string) {
          if (name === "style") this.style = value;
        },
        getComputedTextLength() {
          calls.push(this.textContent);
          return length(this.textContent, this.style);
        },
      };
      texts.push(text);
      return text;
    },
  } as unknown as Document;
  return { doc, calls, texts };
}

const fallback: Measure = { width: (text) => text.length * 5 };
const byFont = (value: string, style: string | null) => value.length * (style?.includes("700") ? 9 : 7);

describe("text measuring", () => {
  it("keeps one text per font and gives each string the width of its own font", () => {
    const fake = fakeDoc(byFont);
    const measure = drawnMeasure(fake.doc, fallback);
    const bold: FontSpec = { ...TEXT.label, weight: 700 };
    expect(measure.width("ab", TEXT.callout)).toBe(14);
    expect(measure.width("ab", bold)).toBe(18);
    expect(measure.width("abc", TEXT.callout)).toBe(21);
    expect(measure.width("abc", bold)).toBe(27);
    expect(fake.texts).toHaveLength(2);
  });

  it("shares widths between measures of the same owner, and not between owners", () => {
    const fake = fakeDoc(byFont);
    const owner = {};
    const a = drawnMeasure(fake.doc, fallback, widthStore(fake.doc, owner));
    expect(a.width("abcd", TEXT.callout)).toBe(28);
    const b = drawnMeasure(fake.doc, fallback, widthStore(fake.doc, owner));
    expect(b.width("abcd", TEXT.callout)).toBe(28);
    expect(fake.calls).toEqual(["abcd"]);
    const c = drawnMeasure(fake.doc, fallback, widthStore(fake.doc, {}));
    expect(c.width("abcd", TEXT.callout)).toBe(28);
    expect(fake.calls).toEqual(["abcd", "abcd"]);
  });

  it("forgets the shared widths when the page has loaded a font", () => {
    const listeners: (() => void)[] = [];
    const fake = fakeDoc(byFont);
    (fake.doc as unknown as { fonts: object }).fonts = { addEventListener: (_type: string, listener: () => void) => listeners.push(listener) };
    const owner = {};
    drawnMeasure(fake.doc, fallback, widthStore(fake.doc, owner)).width("abcd", TEXT.callout);
    for (const listener of listeners) listener();
    drawnMeasure(fake.doc, fallback, widthStore(fake.doc, owner)).width("abcd", TEXT.callout);
    expect(fake.calls).toEqual(["abcd", "abcd"]);
  });
});

function greedy(text: string, font: FontSpec, maxWidth: number, measure: Measure): string[] {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const candidate = line === "" ? word : `${line} ${word}`;
    if (line === "" || measure.width(candidate, font) <= maxWidth) {
      line = candidate;
      continue;
    }
    lines.push(line);
    line = word;
  }
  if (line !== "") lines.push(line);
  return lines;
}

describe("wrapping with widths measured in batches", () => {
  const words = "a quick brown fox jumps over the lazy dog while seven tall wizards quietly box jumping zebras and one extraordinarily long word".split(" ");
  const scales = [0.3, 0.6, 1, 1.4, 3];
  it("breaks every text where a word by word wrap breaks it", async () => {
    const { wrap } = await import("../src/render/measure.js");
    for (const scale of scales) {
      const exact: Measure = { width: (text) => text.length * 7 * scale };
      let batches = 0;
      const batched: Measure = { width: exact.width, many: (items) => (batches++, items.map(([t, f]) => exact.width(t, f))) };
      for (let n = 0; n <= words.length; n++) {
        const text = `  ${words.slice(0, n).join("  ")} `;
        for (const max of [0, 20, 60, 90, 140, 300, 2000]) {
          expect(wrap(text, TEXT.label, max, batched)).toEqual(greedy(text, TEXT.label, max, exact));
          expect(wrap(text, TEXT.label, max, exact)).toEqual(greedy(text, TEXT.label, max, exact));
        }
      }
      expect(batches).toBeGreaterThan(0);
    }
  });

  it("measures one batch per line of a short label", async () => {
    const { wrap } = await import("../src/render/measure.js");
    const fake = fakeDoc((value) => value.length * 7);
    const measure = drawnMeasure(fake.doc, fallback);
    let reads = 0;
    const counted: Measure = { width: measure.width, many: (items) => (reads++, measure.many!(items)) };
    expect(wrap("one two three four five six", TEXT.label, 70, counted)).toEqual(["one two", "three four", "five six"]);
    expect(reads).toBeLessThanOrEqual(3);
  });

  it("measures many texts of several fonts in one batch, each with its own font", () => {
    const fake = fakeDoc(byFont);
    const measure = drawnMeasure(fake.doc, fallback);
    const bold: FontSpec = { ...TEXT.label, weight: 700 };
    expect(measure.many!([["ab", TEXT.callout], ["ab", bold], ["abc", TEXT.callout], ["ab", TEXT.callout]])).toEqual([14, 18, 21, 14]);
    expect(fake.calls).toEqual(["ab", "ab", "abc"]);
    expect(measure.width("abc", TEXT.callout)).toBe(21);
    expect(fake.calls).toHaveLength(3);
  });

  it("fills the widths a wrap needs ahead, for many texts at once, so the wrap itself measures nothing", async () => {
    const { prefetchWraps, wrap } = await import("../src/render/measure.js");
    const exact = (text: string, font: FontSpec) => text.length * (font.weight >= 700 ? 9 : 7);
    const texts: [string, FontSpec, number][] = [
      ["one two three four five six", TEXT.label, 70],
      ["a much longer sublabel that runs over several lines of its box", TEXT.callout, 100],
      ["short", TEXT.label, 200],
      ["", TEXT.label, 50],
      ["word", { ...TEXT.label, weight: 700 }, 10],
    ];
    const fake = fakeDoc(byFont);
    const measure = drawnMeasure(fake.doc, fallback);
    let batches = 0;
    const counted: Measure = { width: measure.width, many: (items) => (batches++, measure.many!(items)) };
    prefetchWraps(counted, texts);
    const most = Math.max(...texts.map(([text, font, max]) => greedy(text, font, max, { width: exact }).length));
    expect(batches).toBeLessThanOrEqual(most + 1);
    const before = fake.calls.length;
    for (const [text, font, max] of texts) {
      const lines = wrap(text, font, max, measure);
      expect(lines).toEqual(greedy(text, font, max, { width: exact }));
      for (const line of lines) if (line !== "") measure.width(line, font);
    }
    expect(fake.calls.slice(before)).toEqual([]);
  });

  it("gives the fallback widths in a batch while the drawing is not in the page, and keeps none", () => {
    const fake = fakeDoc(() => 99);
    (fake.doc.createElementNS("x", "svg") as unknown as { isConnected: boolean }).isConnected = false;
    const measure = drawnMeasure(fake.doc, fallback);
    expect(measure.many!([["ab", TEXT.label], ["abc", TEXT.callout], ["ab", TEXT.label]])).toEqual([10, 15, 10]);
    expect(fake.calls).toEqual([]);
  });
});
