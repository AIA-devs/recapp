import type { FontSpec, Measure } from "../core/template.js";
import { make, setAttr, setOpacity, setText } from "./svg.js";
import { wrap } from "./measure.js";
import { baselineOffset } from "./fonts.js";

export interface TextLayout {
  x: number;
  y: number;
  anchor: "start" | "middle" | "end";
  width: number;
  line: number;
}

export class TextBlock {
  readonly group: SVGGElement;
  private readonly text: SVGTextElement;
  private readonly strikes: SVGLineElement[] = [];
  private spans: SVGTSpanElement[] = [];
  private current: string | null = null;
  private lines: string[] = [];
  private widths: number[] = [];

  constructor(
    private readonly doc: Document,
    parent: Element,
    cls: string,
    private readonly font: FontSpec,
    private readonly measure: Measure,
  ) {
    this.group = make(doc, "g", {}, parent);
    this.text = make(doc, "text", { class: cls }, this.group);
  }

  lineCount(): number {
    return this.lines.length;
  }

  lineWidths(): number[] {
    return this.widths;
  }

  set(value: string | null, layout: TextLayout): void {
    if (value !== this.current) {
      this.current = value;
      this.lines = value === null ? [] : wrap(value, this.font, layout.width, this.measure);
      this.widths = this.lines.map((line) => this.measure.width(line, this.font));
      while (this.spans.length < this.lines.length) this.spans.push(make(this.doc, "tspan", {}, this.text));
      while (this.spans.length > this.lines.length) this.spans.pop()?.remove();
      this.spans.forEach((span, i) => setText(span, this.lines[i] ?? ""));
    }
    setAttr(this.text, "text-anchor", layout.anchor);
    this.spans.forEach((span, i) => {
      setAttr(span, "x", layout.x);
      setAttr(span, "y", layout.y + i * layout.line + layout.line / 2 + baselineOffset(this.font.size));
    });
    this.layout = layout;
  }

  private layout: TextLayout | null = null;

  strike(amount: number, cls = "rv-strike"): void {
    const layout = this.layout;
    if (!layout) return;
    while (this.strikes.length < this.lines.length) this.strikes.push(make(this.doc, "line", { class: cls }, this.group));
    this.strikes.forEach((line, i) => {
      const w = this.widths[i] ?? 0;
      if (i >= this.lines.length || amount <= 0) {
        setOpacity(line, 0);
        return;
      }
      const x0 = layout.anchor === "start" ? layout.x : layout.anchor === "middle" ? layout.x - w / 2 : layout.x - w;
      const y = layout.y + i * layout.line + layout.line / 2 + 0.5;
      setAttr(line, "x1", x0 - 1);
      setAttr(line, "x2", x0 + w + 1);
      setAttr(line, "y1", y);
      setAttr(line, "y2", y);
      setOpacity(line, amount);
    });
  }

  opacity(value: number): void {
    setOpacity(this.group, value);
  }

  fill(value: string | null): void {
    setAttr(this.text, "style", value === null ? null : `fill: ${value}`);
  }
}
