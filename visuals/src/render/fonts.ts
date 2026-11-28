import type { FontSpec } from "../core/template.js";

export const SANS = 'system-ui, -apple-system, "Segoe UI", "Helvetica Neue", Ubuntu, Cantarell, "Noto Sans", "DejaVu Sans", sans-serif';
export const MONO = 'ui-monospace, "SF Mono", SFMono-Regular, Menlo, "Cascadia Mono", Consolas, "DejaVu Sans Mono", monospace';

export interface TextStyle extends FontSpec {
  line: number;
  italic?: boolean;
}

export const TEXT = {
  label: { size: 13.5, weight: 600, family: "sans", line: 18 },
  sublabel: { size: 11.5, weight: 400, family: "sans", line: 15 },
  sublabelMono: { size: 11, weight: 400, family: "mono", line: 15 },
  edgeLabel: { size: 11.5, weight: 500, family: "sans", line: 15 },
  groupLabel: { size: 11.5, weight: 600, family: "sans", line: 14 },
  badge: { size: 10.5, weight: 600, family: "sans", line: 13 },
  packet: { size: 10.5, weight: 600, family: "sans", line: 13 },
  callout: { size: 12.5, weight: 400, family: "sans", line: 17 },
  title: { size: 15, weight: 600, family: "sans", line: 20 },
  frameTitle: { size: 12.5, weight: 600, family: "sans", line: 16 },
} as const satisfies Record<string, TextStyle>;

export function fontString(font: FontSpec & { italic?: boolean }): string {
  return `${font.italic ? "italic " : ""}${String(font.weight)} ${String(font.size)}px ${font.family === "mono" ? MONO : SANS}`;
}

export function isCodeLike(text: string): boolean {
  return /[/._#:(){}<>=@[\]]/.test(text) || /^[a-z0-9_-]+$/.test(text);
}
