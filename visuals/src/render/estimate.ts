import { isWide, UNITS } from "../core/text-units.js";
import type { FontSpec, Measure } from "../core/template.js";

const REGULAR: readonly [number, string][] = [
  [0.28, "'"],
  [0.29, "ijl"],
  [0.3, "I"],
  [0.33, " ,."],
  [0.35, "/:;\\|"],
  [0.36, "f"],
  [0.37, "-"],
  [0.4, "()[]t"],
  [0.41, "!"],
  [0.42, "r"],
  [0.47, "\""],
  [0.51, "*J`"],
  [0.53, "s"],
  [0.54, "z"],
  [0.56, "c"],
  [0.57, "?L_"],
  [0.59, "k"],
  [0.6, "vxy"],
  [0.62, "FTao"],
  [0.63, "e"],
  [0.65, "$0123456789bdghnpqu{}"],
  [0.68, "EKPSY"],
  [0.7, "ABVXZ"],
  [0.73, "CR"],
  [0.74, "U"],
  [0.76, "HN"],
  [0.78, "D"],
  [0.79, "&G"],
  [0.8, "OQ"],
  [0.83, "w"],
  [0.85, "#+<=>^~"],
  [0.88, "M"],
  [0.96, "%"],
  [0.99, "m"],
  [1, "W"],
  [1.03, "@"],
];

const BOLD: readonly [number, string][] = [
  [0.31, "'"],
  [0.35, "ijl"],
  [0.36, " "],
  [0.37, "/\\|"],
  [0.38, "I"],
  [0.39, ",."],
  [0.41, ":;"],
  [0.42, "-"],
  [0.44, "f"],
  [0.47, "!()[]"],
  [0.49, "t"],
  [0.5, "r"],
  [0.51, "`"],
  [0.53, "\"*"],
  [0.57, "J_"],
  [0.59, "z"],
  [0.6, "c"],
  [0.61, "s"],
  [0.62, "?"],
  [0.65, "L"],
  [0.66, "vxy"],
  [0.68, "k"],
  [0.69, "EFTae"],
  [0.7, "o"],
  [0.71, "$0123456789"],
  [0.72, "hnu{}"],
  [0.73, "Sbdgpq"],
  [0.74, "YZ"],
  [0.75, "CP"],
  [0.77, "B"],
  [0.78, "RX"],
  [0.79, "AKV"],
  [0.83, "GU"],
  [0.84, "D"],
  [0.85, "#+<=>HN^~"],
  [0.86, "OQ"],
  [0.89, "&"],
  [0.94, "w"],
  [1.01, "@M"],
  [1.02, "%"],
  [1.06, "m"],
  [1.12, "W"],
];

const MONO = 0.63;

function table(groups: readonly [number, string][]): { widths: Map<string, number>; widest: number } {
  const widths = new Map<string, number>();
  let widest = 0;
  for (const [width, chars] of groups) {
    for (const ch of chars) widths.set(ch, width);
    widest = Math.max(widest, width);
  }
  return { widths, widest };
}

const TABLES = { regular: table(REGULAR), bold: table(BOLD) };

export const estimateMeasure: Measure = {
  width(text: string, font: FontSpec): number {
    if (font.family === "mono") {
      let units = 0;
      for (const ch of text) units += isWide(ch.codePointAt(0) ?? 0) ? UNITS.wide : MONO;
      return units * font.size;
    }
    const { widths, widest } = font.weight >= 600 ? TABLES.bold : TABLES.regular;
    let sum = 0;
    for (const ch of text) sum += widths.get(ch) ?? (isWide(ch.codePointAt(0) ?? 0) ? UNITS.wide : widest);
    return sum * font.size;
  },
};
