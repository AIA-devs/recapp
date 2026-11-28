import { motionCurve } from "../src/core/curve.js";
import type { CameraRegion, Motion } from "../src/core/frame.js";
import type { Framing, Obstacles, Rect, SceneBase, SceneEngine, SceneView, TemplateFrame, ViewAt, ViewEnv } from "../src/core/template.js";
import { actionProgress, kindOrder, type ActionSeed, type StepTimeline } from "../src/core/timeline.js";

// A template of the tests' own whose rows open and close (SPEC 3.10 point 13, ARCHITECTURE 4.1 row 13).
// Opening a row moves the rows below it by its detail, over 800 ms of its own `rows` action. Its camera
// region never changes, so it has no `camera` action: the view's `bounds` reads the rows' progress from
// `at.frame`, and the camera rides the rows it frames.

export interface RowsScene extends SceneBase {
  rows: string[];
  frame: string[];
  steps: (SceneBase["steps"][number] & { open?: string | null })[];
}

export interface RowsFrame extends TemplateFrame {
  step: number;
  open: { from: string | null; to: string | null; p: number };
}

export const ROWS = { width: 240, height: 40, gap: 12, detail: 120 } as const;

function openAt(scene: RowsScene, step: number): string | null {
  let open: string | null = null;
  for (let i = 0; i <= step && i < scene.steps.length; i++) {
    const value = scene.steps[i]?.open;
    if (value !== undefined) open = value;
  }
  return open;
}

export function rowRects(scene: RowsScene, open: RowsFrame["open"]): Map<string, Rect> {
  const out = new Map<string, Rect>();
  let y = 0;
  for (const id of scene.rows) {
    const openness = (open.from === id ? 1 - open.p : 0) + (open.to === id ? open.p : 0);
    const height = ROWS.height + ROWS.detail * openness;
    out.set(id, { x: 0, y, width: ROWS.width, height });
    y += height + ROWS.gap;
  }
  return out;
}

export class RowsEngine implements SceneEngine<RowsFrame> {
  readonly kinds = kindOrder(["rows"]);

  constructor(readonly scene: RowsScene) {}

  get stepCount(): number {
    return this.scene.steps.length;
  }

  seeds(step: number): ActionSeed[] {
    if (openAt(this.scene, step - 1) === openAt(this.scene, step)) return [];
    return [{ id: "rows", kind: "rows", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: 800 } }];
  }

  private base(step: number, from: string | null, to: string | null, p: number): RowsFrame {
    const region: CameraRegion = { kind: "ids", ids: this.scene.frame };
    return { common: { titles: [], callouts: [], camera: { from: region, to: region, p: 1, fade: 1 }, sceneFade: 1 }, step, open: { from, to, p } };
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion): RowsFrame {
    const from = openAt(this.scene, step - 1);
    const to = openAt(this.scene, step);
    const u = actionProgress(timeline.byId.get("rows"), t);
    return this.base(step, from, to, motion === "reduced" ? u : motionCurve(u));
  }

  leaving(step: number): RowsFrame {
    const open = openAt(this.scene, step);
    return this.base(step, open, open, 1);
  }

  createView(env: ViewEnv): SceneView<RowsFrame> {
    return new RowsView(this.scene, env);
  }
}

const SVG = "http://www.w3.org/2000/svg";

class RowsView implements SceneView<RowsFrame> {
  readonly element: SVGGElement;
  readonly world: SVGGElement;
  readonly content: SVGGElement;
  private readonly rects = new Map<string, SVGRectElement>();

  constructor(
    private readonly scene: RowsScene,
    env: ViewEnv,
  ) {
    const doc = env.document;
    this.element = doc.createElementNS(SVG, "g") as SVGGElement;
    this.element.setAttribute("class", "rv-scene rv-rows");
    this.world = doc.createElementNS(SVG, "g") as SVGGElement;
    this.world.setAttribute("class", "rv-world");
    this.element.appendChild(this.world);
    this.content = doc.createElementNS(SVG, "g") as SVGGElement;
    this.world.appendChild(this.content);
    for (const id of scene.rows) {
      const rect = doc.createElementNS(SVG, "rect") as SVGRectElement;
      rect.setAttribute("data-id", id);
      this.content.appendChild(rect);
      this.rects.set(id, rect);
    }
    this.place({ from: openAt(scene, -1), to: openAt(scene, -1), p: 1 });
  }

  private openOf(at: ViewAt<RowsFrame>): RowsFrame["open"] {
    if (at.frame && at.frame.step === at.step) return at.frame.open;
    const open = openAt(this.scene, at.step);
    return { from: open, to: open, p: 1 };
  }

  private place(open: RowsFrame["open"]): void {
    for (const [id, r] of rowRects(this.scene, open)) {
      const rect = this.rects.get(id);
      rect?.setAttribute("x", String(r.x));
      rect?.setAttribute("y", String(r.y));
      rect?.setAttribute("width", String(r.width));
      rect?.setAttribute("height", String(r.height));
    }
  }

  bounds(region: CameraRegion, at: ViewAt<RowsFrame>): Framing {
    const rects = rowRects(this.scene, this.openOf(at));
    const ids = region.kind === "ids" ? region.ids : [...rects.keys()];
    const list = ids.map((id) => rects.get(id)).filter((r): r is Rect => r !== undefined);
    const x0 = Math.min(...list.map((r) => r.x));
    const y0 = Math.min(...list.map((r) => r.y));
    const x1 = Math.max(...list.map((r) => r.x + r.width));
    const y1 = Math.max(...list.map((r) => r.y + r.height));
    return { rect: { x: x0, y: y0, width: x1 - x0, height: y1 - y0 }, scale: 1 };
  }

  anchor(id: string, at: ViewAt<RowsFrame>): Rect | undefined {
    return rowRects(this.scene, this.openOf(at)).get(id);
  }

  obstacles(): Obstacles {
    return { rects: [], lines: [] };
  }

  fits(): boolean {
    return true;
  }

  draw(frame: RowsFrame): void {
    this.place(frame.open);
  }

  destroy(): void {
    this.element.remove();
  }
}
