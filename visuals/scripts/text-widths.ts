import { resolve } from "node:path";
import { chromium } from "playwright";
import { UNITS } from "../src/core/text-units.js";
import { estimateMeasure } from "../src/render/estimate.js";
import { fontString } from "../src/render/fonts.js";
import { harness, serve } from "./serve.js";

const ROOT = resolve(import.meta.dirname, "..");
const SIZE = 13;
const RANGE = (from: number, to: number): string => Array.from({ length: to - from + 1 }, (_, i) => String.fromCodePoint(from + i)).join("");

type Rule = "mean" | "max";

interface Class {
  name: string;
  chars: string;
  rule: Rule;
}

const CLASSES: Class[] = [
  { name: "lowercase", chars: RANGE(97, 122), rule: "mean" },
  { name: "punctuation", chars: " !\"#$&'(),-.:;?@[\\]_`{|}~/", rule: "mean" },
  { name: "uppercase", chars: RANGE(65, 90), rule: "mean" },
  { name: "digits", chars: RANGE(48, 57), rule: "mean" },
  { name: "operators", chars: "×−=≈<>→←↔⇒±≤≥≠≡∑∏√∞∂∫∈∪∩∧∨¬∀∃÷+^★✓✗⚠", rule: "max" },
  { name: "wide", chars: "漢字仮名かなカナ한글日本語中文，。「」ＡＢＣ１２３😀🔥✅❌", rule: "max" },
];

interface Face {
  name: string;
  family: "sans" | "mono";
  weight: number;
  limits: Record<string, number>;
}

const FACES: Face[] = [
  { name: "regular", family: "sans", weight: 400, limits: { lowercase: UNITS.regular, punctuation: UNITS.regular, uppercase: UNITS.regularTall, digits: UNITS.regularTall, operators: UNITS.symbol, wide: UNITS.wide } },
  { name: "medium", family: "sans", weight: 500, limits: { lowercase: UNITS.regular, punctuation: UNITS.regular, uppercase: UNITS.regularTall, digits: UNITS.regularTall, operators: UNITS.symbol, wide: UNITS.wide } },
  { name: "semibold", family: "sans", weight: 600, limits: { lowercase: UNITS.bold, punctuation: UNITS.bold, uppercase: UNITS.boldTall, digits: UNITS.boldTall, operators: UNITS.symbol, wide: UNITS.wide } },
  { name: "bold", family: "sans", weight: 700, limits: { lowercase: UNITS.bold, punctuation: UNITS.bold, uppercase: UNITS.boldTall, digits: UNITS.boldTall, operators: UNITS.symbol, wide: UNITS.wide } },
  { name: "mono", family: "mono", weight: 400, limits: { lowercase: UNITS.mono, punctuation: UNITS.mono, uppercase: UNITS.mono, digits: UNITS.mono, operators: UNITS.mono, wide: UNITS.wide } },
  { name: "mono semibold", family: "mono", weight: 600, limits: { lowercase: UNITS.mono, punctuation: UNITS.mono, uppercase: UNITS.mono, digits: UNITS.mono, operators: UNITS.mono, wide: UNITS.wide } },
];

const PRINTABLE = RANGE(32, 126);
const MARGIN = 1e-9;

async function measureAll(texts: Map<string, string[]>): Promise<Map<string, number[]>> {
  const server = await serve(ROOT, { "/harness.html": harness(1280, 720) });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    await page.goto(`${server.url}/harness.html`);
    await page.waitForFunction(() => (window as unknown as { harnessReady?: boolean }).harnessReady === true);
    const jobs = [...texts].map(([font, chars]) => ({ font, chars }));
    const rows = await page.evaluate(
      async ({ jobs, size }) => {
        await document.fonts.ready;
        const NS = "http://www.w3.org/2000/svg";
        const svg = document.createElementNS(NS, "svg");
        const text = document.createElementNS(NS, "text");
        svg.appendChild(text);
        document.body.appendChild(svg);
        return jobs.map((job) => {
          text.setAttribute("style", `font: ${job.font}; white-space: pre`);
          return job.chars.map((ch) => {
            text.textContent = ch;
            return text.getComputedTextLength() / size;
          });
        });
      },
      { jobs, size: SIZE },
    );
    return new Map(jobs.map((job, i) => [job.font, rows[i] as number[]]));
  } finally {
    await browser.close();
    await server.close();
  }
}

async function main(): Promise<void> {
  const texts = new Map<string, string[]>();
  for (const face of FACES) {
    const font = fontString({ size: SIZE, weight: face.weight, family: face.family });
    texts.set(font, [...new Set([...CLASSES.flatMap((c) => [...c.chars]), ...PRINTABLE])]);
  }
  const widths = await measureAll(texts);
  let under = 0;
  const pad = (s: string, n: number): string => s.padEnd(n);
  const num = (n: number): string => n.toFixed(3).padStart(7);
  console.log(pad("face", 15) + pad("class", 13) + pad("rule", 6) + "   min   mean    max  constant  widest");
  for (const face of FACES) {
    const font = fontString({ size: SIZE, weight: face.weight, family: face.family });
    const chars = texts.get(font) as string[];
    const of = (set: string): number[] => [...set].map((ch) => widths.get(font)?.[chars.indexOf(ch)] as number);
    for (const cls of CLASSES) {
      const values = of(cls.chars);
      const mean = values.reduce((a, b) => a + b, 0) / values.length;
      const max = Math.max(...values);
      const measured = cls.rule === "mean" ? mean : max;
      const limit = face.limits[cls.name] as number;
      const bad = limit + MARGIN < measured;
      if (bad) under++;
      console.log(pad(face.name, 15) + pad(cls.name, 13) + pad(cls.rule, 6) + num(Math.min(...values)) + num(mean) + num(max) + num(limit) + `  ${[...cls.chars][values.indexOf(max)] ?? ""}${bad ? "  UNDER" : ""}`);
    }
  }
  for (const face of FACES) {
    const font = fontString({ size: SIZE, weight: face.weight, family: face.family });
    const chars = texts.get(font) as string[];
    const spec = { size: SIZE, weight: face.weight, family: face.family, line: SIZE };
    const lacking = chars.filter((ch, i) => estimateMeasure.width(ch, spec) / SIZE + MARGIN < (widths.get(font)?.[i] as number));
    if (lacking.length > 0) {
      under += lacking.length;
      console.log(`${face.name}: the estimating measure is narrower than Chromium for ${lacking.join(" ")}`);
    }
  }
  console.log(under === 0 ? "every constant and the estimating measure are at least the width measured in Chromium" : `${String(under)} below the measured width`);
  if (under > 0) process.exitCode = 1;
}

await main();
