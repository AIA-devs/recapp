import type { CameraRegion } from "../../core/frame.js";
import type { CalloutSide, CameraState, Cover, Framing, Obstacles, Rect, SceneView, Shape, ViewAt, ViewEnv } from "../../core/template.js";
import { inflate, union } from "../../layout/geometry.js";
import { make } from "../../render/svg.js";
import type { FormulaEngine } from "./engine.js";
import type { FormulaFrame } from "./frame.js";
import { layoutFormula, type FormulaGeo } from "./layout.js";
import { FormulaPicture } from "./picture.js";
import { formulaShapes } from "./select.js";
import type { FormulaState } from "./state.js";

const CAMERA_ROOM = 8;

export class FormulaView implements SceneView<FormulaFrame> {
  readonly element: SVGGElement;
  readonly world: SVGGElement;
  readonly content: SVGGElement;
  readonly geo: FormulaGeo;
  private readonly picture: FormulaPicture;
  private readonly obstacleCache = new Map<number, Obstacles>();

  constructor(
    readonly engine: FormulaEngine,
    readonly env: ViewEnv,
  ) {
    const doc = env.document;
    this.geo = layoutFormula(engine.scene, engine.scene.steps, env.measure);
    this.element = make(doc, "g", { class: "rv-scene rv-formula" });
    this.world = make(doc, "g", { class: "rv-world" }, this.element);
    this.content = make(doc, "g", { class: "rv-content" }, this.world);
    this.picture = new FormulaPicture(doc, this.content, this.geo, env);
  }

  fits(): boolean {
    return true;
  }

  private state(step: number): FormulaState {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, step)));
  }

  private rectOf(id: string): Rect | undefined {
    const rect = this.picture.lineRect(id) ?? this.picture.termRect(id);
    return rect ? inflate(rect, CAMERA_ROOM) : undefined;
  }

  bounds(region: CameraRegion, at: ViewAt<FormulaFrame>): Framing {
    if (region.kind !== "ids") return { rect: this.geo.bounds, scale: 1 };
    const rects: Rect[] = [];
    for (const id of region.ids) {
      const rect = this.rectOf(id);
      if (rect) rects.push(rect);
    }
    if (rects.length === 0) return this.bounds({ kind: "all" }, at);
    return { rect: union(rects), scale: 1 };
  }

  anchor(id: string): Rect | undefined {
    return this.picture.termRect(id) ?? this.picture.lineRect(id);
  }

  obstacles(step: number): Obstacles {
    const known = this.obstacleCache.get(step);
    if (known) return known;
    const state = this.state(step);
    const rects: Rect[] = [];
    for (const [id, line] of this.geo.lines) if (state.drawn.has(id)) rects.push(line.rect);
    const out = { rects, lines: [] };
    this.obstacleCache.set(step, out);
    return out;
  }

  draw(frame: FormulaFrame, _camera: CameraState): void {
    this.picture.draw({ objects: frame.objects, parts: frame.parts, puts: frame.puts, strikes: frame.strikes, opacity: 1 });
  }

  covers(): readonly Cover[] {
    return this.picture.covers();
  }

  shapes(at: ViewAt<FormulaFrame>): Shape[] {
    return formulaShapes(this.engine, this.geo, at);
  }

  calloutSide(id: string): CalloutSide | null {
    return this.geo.lines.has(id) ? "right" : null;
  }

  destroy(): void {
    this.element.remove();
  }
}
