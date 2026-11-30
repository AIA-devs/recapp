import type { Cover, Rect, ViewEnv } from "../../core/template.js";
import type { Point, Polyline } from "../../layout/geometry.js";
import { make, setAttr, setOpacity, setText, translate } from "../../render/svg.js";
import { baselineOffset } from "../../render/fonts.js";
import type { HopFrame } from "./frame.js";
import { STYLE } from "./layout.js";

const HEIGHT = 20;
const PAD = 8;
const CIRCLE = 10;
const BEFORE = 4;

interface HopShape {
  root: SVGGElement;
  halo: SVGRectElement;
  body: SVGRectElement;
  text: SVGTextElement;
  strike: SVGLineElement;
  cross: SVGPathElement;
  kind: string;
}

export interface HopSize {
  w: number;
  h: number;
}

export function hopSize(frame: HopFrame, measure: ViewEnv["measure"]): HopSize {
  const hop = frame.hop;
  if (hop.kind === "fail") return { w: 26, h: HEIGHT };
  if (hop.value !== null) return { w: Math.ceil(measure.width(hop.value, STYLE.hop)) + 2 * PAD, h: HEIGHT };
  return { w: 2 * CIRCLE, h: 2 * CIRCLE };
}

export function hopAt(poly: Polyline, size: HopSize, frame: HopFrame): Point {
  const half = size.w / 2 + BEFORE;
  const end = frame.hop.kind === "fail" ? poly.length / 2 : poly.length - half;
  const s0 = Math.min(half, end);
  const s = s0 + (Math.max(s0, end) - s0) * frame.fraction;
  return poly.at(poly.length > 0 ? s / poly.length : 0).point;
}

export class HopLayer {
  readonly root: SVGGElement;
  private readonly shapes = new Map<string, HopShape>();
  private shown: Rect[] = [];

  constructor(
    private readonly doc: Document,
    parent: Element,
    private readonly env: ViewEnv,
  ) {
    this.root = make(doc, "g", { class: "rv-gw-hops" }, parent);
  }

  covers(): Cover[] {
    return [];
  }

  rects(): readonly Rect[] {
    return this.shown;
  }

  draw(frames: readonly HopFrame[], polys: ReadonlyMap<string, Polyline>, tabOf: (node: string) => number | null, graph: number): void {
    const used = new Set<string>();
    this.shown = [];
    for (const frame of frames) {
      const poly = polys.get(frame.hop.edge);
      if (!poly) continue;
      const key = frame.hop.id;
      used.add(key);
      let shape = this.shapes.get(key);
      if (!shape) {
        const root = make(this.doc, "g", { class: "rv-gw-hop" }, this.root);
        const halo = make(this.doc, "rect", { class: "rv-gw-hop-halo", rx: 11 }, root);
        const body = make(this.doc, "rect", { class: "rv-gw-hop-body", rx: 10 }, root);
        const cross = make(this.doc, "path", { class: "rv-gw-hop-cross", d: "M-3.4 -3.4 3.4 3.4M3.4 -3.4-3.4 3.4" }, root);
        const text = make(this.doc, "text", { class: "rv-gw-hop-text", "text-anchor": "middle", y: baselineOffset(STYLE.hop.size) }, root);
        const strike = make(this.doc, "line", { class: "rv-gw-hop-strike" }, root);
        shape = { root, halo, body, text, strike, cross, kind: "" };
        this.shapes.set(key, shape);
      }
      const size = hopSize(frame, this.env.measure);
      const at = hopAt(poly, size, frame);
      const hop = frame.hop;
      const kind = hop.kind === "fail" ? "fail" : hop.value !== null ? "value" : "tab";
      const refused = frame.refused;
      if (shape.kind !== kind) {
        shape.kind = kind;
        setText(shape.text, kind === "value" ? (hop.value ?? "") : kind === "tab" ? String(tabOf(hop.to ?? "") ?? "") : "");
        setOpacity(shape.cross, kind === "fail" ? 1 : 0);
        setOpacity(shape.text, kind === "fail" ? 0 : 1);
      }
      if (kind === "tab") setText(shape.text, String(tabOf(hop.to ?? "") ?? ""));
      const rx = size.h / 2;
      for (const el of [shape.halo, shape.body]) {
        setAttr(el, "x", -size.w / 2 - (el === shape.halo ? 2.5 : 0));
        setAttr(el, "y", -size.h / 2 - (el === shape.halo ? 2.5 : 0));
        setAttr(el, "width", size.w + (el === shape.halo ? 5 : 0));
        setAttr(el, "height", size.h + (el === shape.halo ? 5 : 0));
        setAttr(el, "rx", rx + (el === shape.halo ? 2.5 : 0));
      }
      setAttr(shape.body, "class", `rv-gw-hop-body${kind === "fail" ? " rv-gw-hop-fail" : ""}${refused > 0.01 ? " rv-gw-hop-refused" : ""}`);
      setAttr(shape.text, "class", `rv-gw-hop-text${refused > 0.01 ? " rv-gw-hop-text-refused" : ""}`);
      const tw = this.env.measure.width(hop.value ?? "", STYLE.hop);
      setAttr(shape.strike, "x1", -tw / 2 - 1);
      setAttr(shape.strike, "x2", tw / 2 + 1);
      setAttr(shape.strike, "y1", 0.5);
      setAttr(shape.strike, "y2", 0.5);
      setOpacity(shape.strike, kind === "value" ? refused : 0);
      setAttr(shape.root, "transform", translate(at.x, at.y));
      setOpacity(shape.root, frame.opacity * graph);
      this.shown.push({ x: at.x - size.w / 2, y: at.y - size.h / 2, width: size.w, height: size.h });
    }
    for (const [key, shape] of this.shapes) {
      if (used.has(key)) continue;
      shape.root.remove();
      this.shapes.delete(key);
    }
  }
}
