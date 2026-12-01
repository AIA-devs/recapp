import type { Cover, ViewEnv } from "../../core/template.js";
import { make, setOpacity, translate } from "../../render/svg.js";
import type { GwFrame } from "./frame.js";
import type { Inside, InsideDraw } from "./inside.js";
import { TextBlock } from "../../render/text.js";
import { baselineOffset } from "../../render/fonts.js";
import { S, STYLE, type OpenGeo } from "./layout.js";
import { rectPath } from "../../render/facts.js";

const FRAME_RADIUS = 14;

export class OpenView {
  readonly root: SVGGElement;
  private readonly drawing: InsideDraw | null;
  constructor(doc: Document, parent: Element, readonly geo: OpenGeo, titleText: string, env: ViewEnv, inside: Inside | null = null, hatch = "") {
    const g = this.geo;
    this.root = make(doc, "g", { class: "rv-gw-open", transform: translate(g.origin.x, g.origin.y, g.scale) }, parent);
    make(doc, "path", { class: "rv-gw-frame", d: rectPath(g.frame.x, g.frame.y, g.frame.width, g.frame.height, FRAME_RADIUS) }, this.root);
    make(doc, "line", { class: "rv-frame-rule", x1: g.frame.x, x2: g.frame.x + g.frame.width, y1: g.frame.y + g.title.height, y2: g.frame.y + g.title.height }, this.root);
    const title = new TextBlock(doc, this.root, "rv-title-text", { size: 13, weight: 600, family: "sans" }, env.measure);
    title.set(titleText, { x: g.frame.x + 1.2 * S, y: g.frame.y + (g.title.height - 17) / 2, anchor: "start", width: g.frame.width - 2.4 * S, line: 17 });
    const card = g.inside;
    this.drawing = inside ? inside.draw(doc, this.root, g, env, hatch) : null;
    if (!this.drawing) {
      make(doc, "rect", { class: "rv-placeholder-box", x: card.x, y: card.y, width: card.width, height: card.height, rx: 10 }, this.root);
      const name = make(doc, "text", { class: "rv-placeholder-title", x: card.x + card.width / 2, y: card.y + card.height / 2 - 4 }, this.root);
      name.textContent = g.template;
      const note = make(doc, "text", { class: "rv-placeholder-note", x: card.x + card.width / 2, y: card.y + card.height / 2 + 16 }, this.root);
      note.textContent = "drawn when the template is available";
    }
    for (const stub of g.stubs) {
      make(doc, "line", { class: "rv-gw-stub-line", x1: stub.line.a.x, y1: stub.line.a.y, x2: stub.line.b.x, y2: stub.line.b.y }, this.root);
      const text = make(doc, "text", { class: "rv-gw-stub-text", x: stub.side === "start" ? stub.at.x + stub.at.width : stub.at.x, y: stub.line.a.y + baselineOffset(STYLE.sublabel.size), "text-anchor": stub.side === "start" ? "end" : "start" }, this.root);
      text.textContent = stub.text;
    }
    if (g.ends) {
      for (const line of [g.ends.fromLine, g.ends.toLine]) make(doc, "line", { class: "rv-gw-stub-line", x1: line.a.x, y1: line.a.y, x2: line.b.x, y2: line.b.y }, this.root);
    }
  }

  draw(inside: number, frame?: GwFrame): void {
    setOpacity(this.root, inside);
    if (inside > 0 && this.drawing && frame) this.drawing.draw(frame);
  }

  covers(inside: number): Cover[] {
    if (inside <= 0 || !this.drawing) return [];
    const g = this.geo;
    return this.drawing.covers({ x: g.origin.x + g.inside.x * g.scale, y: g.origin.y + g.inside.y * g.scale, k: g.scale });
  }
}
