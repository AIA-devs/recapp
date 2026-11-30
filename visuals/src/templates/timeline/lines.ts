export interface Extent {
  left: number;
  right: number;
}

export function assignLines(texts: readonly Extent[], gap = 0): number[] {
  const order = texts.map((_, i) => i).sort((a, b) => (texts[a] as Extent).left - (texts[b] as Extent).left || a - b);
  const lines: Extent[][] = [];
  const out = new Array<number>(texts.length).fill(0);
  for (const i of order) {
    const text = texts[i] as Extent;
    let line = 0;
    while (line < lines.length && (lines[line] as Extent[]).some((placed) => text.left < placed.right + gap && placed.left < text.right + gap)) line++;
    if (line === lines.length) lines.push([]);
    (lines[line] as Extent[]).push(text);
    out[i] = line;
  }
  return out;
}

export function lineCount(lines: readonly number[]): number {
  return lines.length === 0 ? 0 : Math.max(...lines) + 1;
}

export function chars(text: string): number {
  return [...text].length;
}
