import type { Measure } from "../../core/template.js";
import { monoUnits, uiUnits } from "../../core/text-units.js";
import { TEXT, type TextStyle } from "../../render/fonts.js";

export const L = 13;

export const STYLE = {
  label: TEXT.label,
  sublabel: TEXT.sublabel,
  badge: TEXT.badge,
  caption: { size: 12, weight: 400, family: "sans", line: 17 },
  figure: { size: 12, weight: 500, family: "mono", line: 17 },
  readoutLabel: { size: 12, weight: 400, family: "sans", line: 15 },
  readoutValue: { size: 13, weight: 500, family: "mono", line: 17 },
  decisionLabel: { size: 12, weight: 400, family: "sans", line: 15 },
  outcome: { size: 13, weight: 600, family: "sans", line: 17 },
  ghost: { size: 12, weight: 400, family: "sans", line: 15, italic: true },
  ghostWord: { size: 11, weight: 400, family: "sans", line: 14 },
  math: { size: 1.25 * L, weight: 400, family: "sans", line: 1.8 * L },
  mathItalic: { size: 1.25 * L, weight: 400, family: "sans", line: 1.8 * L, italic: true },
  script: { size: 0.9 * L, weight: 400, family: "sans", line: 1.4 * L },
  scriptItalic: { size: 0.9 * L, weight: 400, family: "sans", line: 1.4 * L, italic: true },
  mathResult: { size: 1.25 * L, weight: 600, family: "sans", line: 1.8 * L },
  rule: { size: 12, weight: 400, family: "sans", line: 17 },
} as const satisfies Record<string, TextStyle>;

export type TextKind = "label" | "sublabel" | "badge" | "caption" | "readoutLabel" | "decisionLabel" | "outcome" | "ghost" | "ghostWord" | "rule";

export interface AnMetrics {
  text(value: string, kind?: TextKind): number;
  mono(value: string, kind?: "figure" | "readoutValue"): number;
  math(value: string, style: "math" | "mathItalic" | "script" | "scriptItalic" | "mathResult"): number;
}

const BOLD_KINDS: ReadonlySet<TextKind> = new Set<TextKind>(["label", "badge", "outcome"]);

export const ESTIMATE_METRICS: AnMetrics = {
  text: (value, kind = "label") => uiUnits(value, BOLD_KINDS.has(kind)),
  mono: (value) => monoUnits(value),
  math(value, style) {
    return (style === "script" || style === "scriptItalic" ? 0.9 : 1.25) * uiUnits(value, style === "mathResult");
  },
};

const TEXT_STYLES: Readonly<Record<TextKind, TextStyle>> = {
  label: STYLE.label,
  sublabel: STYLE.sublabel,
  badge: STYLE.badge,
  caption: STYLE.caption,
  readoutLabel: STYLE.readoutLabel,
  decisionLabel: STYLE.decisionLabel,
  outcome: STYLE.outcome,
  ghost: STYLE.ghost,
  ghostWord: STYLE.ghostWord,
  rule: STYLE.rule,
};

export function realMetrics(measure: Measure): AnMetrics {
  return {
    text: (value, kind = "label") => measure.width(value, TEXT_STYLES[kind]) / L,
    mono: (value, kind = "figure") => measure.width(value, STYLE[kind]) / L,
    math: (value, style) => measure.width(value, STYLE[style]) / L,
  };
}
