import type { Measure } from "../../core/template.js";
import { TEXT, type TextStyle } from "../../render/fonts.js";

export const L = 13;

export const STYLE = {
  label: TEXT.label,
  sublabel: TEXT.sublabel,
  badge: TEXT.badge,
  caption: { size: 12, weight: 400, family: "sans", line: 17 },
  figure: { size: 12, weight: 500, family: "mono", line: 17 },
  readoutLabel: { size: 13, weight: 400, family: "sans", line: 16 },
  readoutValue: { size: 13, weight: 500, family: "mono", line: 17 },
  decisionLabel: { size: 13, weight: 400, family: "sans", line: 16 },
  outcome: { size: 13, weight: 600, family: "sans", line: 17 },
  ghost: { size: 13, weight: 400, family: "sans", line: 16, italic: true },
  ghostWord: { size: 12, weight: 400, family: "sans", line: 15 },
  math: { size: 1.25 * L, weight: 400, family: "sans", line: 1.8 * L },
  mathItalic: { size: 1.25 * L, weight: 400, family: "sans", line: 1.8 * L, italic: true },
  script: { size: 0.9 * L, weight: 400, family: "sans", line: 1.4 * L },
  scriptItalic: { size: 0.9 * L, weight: 400, family: "sans", line: 1.4 * L, italic: true },
  mathResult: { size: 1.25 * L, weight: 600, family: "sans", line: 1.8 * L },
  rule: { size: 13, weight: 400, family: "sans", line: 17 },
} as const satisfies Record<string, TextStyle>;

export type TextKind = "label" | "sublabel" | "badge" | "caption" | "readoutLabel" | "decisionLabel" | "outcome" | "ghost" | "ghostWord" | "rule";

export interface AnMetrics {
  text(value: string, kind?: TextKind): number;
  mono(value: string, kind?: "figure" | "readoutValue"): number;
  math(value: string, style: "math" | "mathItalic" | "script" | "scriptItalic" | "mathResult"): number;
}

function wide(code: number): boolean {
  return (
    (code >= 0x1100 && code <= 0x115f) ||
    (code >= 0x2e80 && code <= 0xa4cf) ||
    (code >= 0xac00 && code <= 0xd7a3) ||
    (code >= 0xf900 && code <= 0xfaff) ||
    (code >= 0xfe30 && code <= 0xfe6f) ||
    (code >= 0xff00 && code <= 0xff60) ||
    (code >= 0xffe0 && code <= 0xffe6) ||
    (code >= 0x20000 && code <= 0x3fffd)
  );
}

function uiText(value: string): number {
  let sum = 0;
  for (const ch of value) sum += wide(ch.codePointAt(0) ?? 0) ? 1.1 : /[A-Z0-9]/.test(ch) ? 0.7 : 0.55;
  return sum;
}

export const ESTIMATE_METRICS: AnMetrics = {
  text: (value) => uiText(value),
  mono(value) {
    let sum = 0;
    for (const ch of value) sum += wide(ch.codePointAt(0) ?? 0) ? 1.1 : 0.6;
    return sum;
  },
  math(value, style) {
    return (style === "script" || style === "scriptItalic" ? 0.9 : 1.25) * uiText(value);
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
