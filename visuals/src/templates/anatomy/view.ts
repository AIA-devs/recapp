import type { CameraRegion } from "../../core/frame.js";
import { loopPhase } from "../../core/object-frames.js";
import type { CalloutSide, CameraState, Cover, Framing, Obstacles, Rect, SceneView, Shape, ViewAt, ViewEnv } from "../../core/template.js";
import { inflate, union } from "../../layout/geometry.js";
import { make, round, setAttr } from "../../render/svg.js";
import { AnatomyDraw } from "./draw.js";
import type { AnEngine } from "./engine.js";
import type { AnFrame } from "./frame.js";
import { layoutOf, type AnLayout } from "./layout.js";
import { anatomyRegion, anatomyShapes } from "./select.js";

const CAMERA_ROOM = 10;

export class AnView implements SceneView<AnFrame> {
  readonly element: SVGGElement;
  readonly world: SVGGElement;
  readonly content: SVGGElement;
  readonly layout: AnLayout;
  private readonly drawing: AnatomyDraw;
  private readonly pattern: SVGPatternElement;
  private readonly obstacleCache = new Map<number, Obstacles>();
  private zoom = NaN;

  constructor(
    readonly engine: AnEngine,
    readonly env: ViewEnv,
  ) {
    const doc = env.document;
    this.layout = layoutOf({ instance: engine.instance, steps: engine.scene.steps, measure: env.measure });
    this.element = make(doc, "g", { class: "rv-scene rv-anatomy" });
    const defs = make(doc, "defs", {}, this.element);
    const hatchId = `${env.idPrefix}-hatch`;
    this.pattern = make(doc, "pattern", { id: hatchId, width: 6, height: 6, patternUnits: "userSpaceOnUse", patternTransform: "rotate(45)" }, defs);
    make(doc, "line", { x1: 0, y1: 0, x2: 0, y2: 6, class: "rv-hatch-line" }, this.pattern);
    this.world = make(doc, "g", { class: "rv-world" }, this.element);
    this.content = make(doc, "g", { class: "rv-content" }, this.world);
    this.drawing = new AnatomyDraw(doc, this.content, this.layout, engine.model, env, `url(#${hatchId})`);
  }

  fits(): boolean {
    return true;
  }

  private rectOf(id: string): Rect | undefined {
    const rect = anatomyRegion(this.layout, this.engine.model, id);
    return rect ? inflate(rect, CAMERA_ROOM) : undefined;
  }

  bounds(region: CameraRegion, at: ViewAt<AnFrame>): Framing {
    const all: Framing = { rect: { x: 0, y: 0, width: this.layout.size.width, height: this.layout.size.height }, scale: 1 };
    if (region.kind !== "ids") return all;
    const rects: Rect[] = [];
    for (const id of region.ids) {
      const rect = this.rectOf(id);
      if (rect) rects.push(rect);
    }
    return rects.length === 0 ? this.bounds({ kind: "all" }, at) : { rect: union(rects), scale: 1 };
  }

  anchor(id: string): Rect | undefined {
    return anatomyRegion(this.layout, this.engine.model, id);
  }

  obstacles(step: number): Obstacles {
    const known = this.obstacleCache.get(step);
    if (known) return known;
    const state = this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, step)));
    const rects: Rect[] = [];
    const model = this.engine.model;
    for (const id of model.index.ids()) {
      if (!state.drawn.has(id) || id === model.wholeId) continue;
      const rect = anatomyRegion(this.layout, model, id);
      if (rect && model.kindOf(id) !== "figure" && model.kindOf(id) !== "term") rects.push(inflate(rect, 4));
    }
    rects.push({ x: 0, y: 0, width: this.layout.card.width, height: this.layout.title.height });
    const out = { rects, lines: [] };
    this.obstacleCache.set(step, out);
    return out;
  }

  draw(frame: AnFrame, camera: CameraState): void {
    if (!(Math.abs(camera.zoom - this.zoom) < 0.002)) {
      this.zoom = camera.zoom;
      setAttr(this.pattern, "patternTransform", `scale(${round(1 / Math.max(0.05, camera.zoom))}) rotate(45)`);
    }
    this.drawing.draw({ objects: frame.objects, paint: frame.paint, phase: loopPhase(frame.t, frame.motion) });
  }

  covers(): readonly Cover[] {
    return this.drawing.covers();
  }

  shapes(at: ViewAt<AnFrame>): Shape[] {
    const state = this.engine.state(Math.max(-1, Math.min(this.engine.stepCount - 1, at.step)));
    return anatomyShapes(this.layout, this.engine.model, state.drawn, (rect) => rect);
  }

  calloutSide(id: string): CalloutSide | null {
    const model = this.engine.model;
    const object = model.get(id);
    if (!object) return null;
    if (object.kind === "figure") return model.parts.length > 1 && model.parts[0] === object.part ? "left" : "right";
    return object.kind === "whole" || object.kind === "rule" || object.kind === "decision" ? "right" : null;
  }

  destroy(): void {
    this.element.remove();
  }
}
