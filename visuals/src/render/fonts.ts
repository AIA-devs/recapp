import type { FontSpec } from "../core/template.js";

export const SANS = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif';
export const MONO = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace';

export interface TextStyle extends FontSpec {
  line: number;
  italic?: boolean;
}

export const TEXT = {
  label: { size: 13, weight: 600, family: "sans", line: 17 },
  sublabel: { size: 12, weight: 400, family: "sans", line: 15 },
  sublabelMono: { size: 12, weight: 400, family: "mono", line: 15 },
  edgeLabel: { size: 13, weight: 500, family: "sans", line: 17 },
  groupLabel: { size: 13, weight: 600, family: "sans", line: 16 },
  badge: { size: 12, weight: 600, family: "sans", line: 14 },
  packet: { size: 13, weight: 600, family: "sans", line: 15 },
  callout: { size: 12.5, weight: 400, family: "sans", line: 17 },
  title: { size: 15, weight: 600, family: "sans", line: 20 },
  frameTitle: { size: 13, weight: 600, family: "sans", line: 17 },
  stubName: { size: 13, weight: 600, family: "sans", line: 17 },
} as const satisfies Record<string, TextStyle>;

export const BASELINE_SHIFT = 0.31;

export function baselineOffset(size: number): number {
  return BASELINE_SHIFT * size;
}

export function fontString(font: FontSpec & { italic?: boolean }): string {
  return `${font.italic ? "italic " : ""}${String(font.weight)} ${String(font.size)}px ${font.family === "mono" ? MONO : SANS}`;
}

export function isCodeLike(text: string): boolean {
  return /[/._#:(){}<>=@[\]]/.test(text) || /^[a-z0-9_-]+$/.test(text);
}
