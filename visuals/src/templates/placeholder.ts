import { tween, type CameraRegion, type Motion } from "../core/frame.js";
import type { Framing, Obstacles, Rect, SceneBase, SceneEngine, SceneView, TemplateFrame, ViewEnv } from "../core/template.js";
import { actionProgress, kindOrder, leaveOpacity, TIMING, type ActionSeed, type StepTimeline } from "../core/timeline.js";

export interface PlaceholderFrame extends TemplateFrame {
  label: ReturnType<typeof tween<string>>;
}

const SVG = "http://www.w3.org/2000/svg";

export class PlaceholderEngine implements SceneEngine<PlaceholderFrame> {
  readonly kinds = kindOrder();

  constructor(readonly scene: SceneBase) {}

  get stepCount(): number {
    return this.scene.steps.length;
  }

  seeds(step: number): ActionSeed[] {
    const definition = this.scene.steps[step];
    if (!definition) throw new RangeError(`No step ${String(step)} in this scene.`);
    return definition.title !== undefined ? [{ id: "title", kind: "title", targets: [], stepOrder: 0, sceneOrder: 0, timing: { at: "t0", duration: TIMING.short } }] : [];
  }

  private base(titles: PlaceholderFrame["common"]["titles"]): PlaceholderFrame {
    const region: CameraRegion = { kind: "all" };
    return { common: { titles, callouts: [], camera: { from: region, to: region, p: 1, fade: 1 }, sceneFade: 1 }, label: tween(this.scene.title, this.scene.title, 1) };
  }

  frame(step: number, t: number, timeline: StepTimeline, motion: Motion): PlaceholderFrame {
    if (step < 0) return this.base([]);
    const titles: PlaceholderFrame["common"]["titles"] = [];
    const previous = step > 0 ? this.scene.steps[step - 1]?.title : undefined;
    const leave = leaveOpacity(t, motion);
    if (previous !== undefined && leave > 0) titles.push({ key: `title:${String(step - 1)}`, step: step - 1, text: previous, opacity: leave });
    const current = this.scene.steps[step]?.title;
    const p = actionProgress(timeline.byId.get("title"), t);
    if (current !== undefined && p > 0) titles.push({ key: `title:${String(step)}`, step, text: current, opacity: p });
    return this.base(titles);
  }

  leaving(step: number, t: number, motion: Motion): PlaceholderFrame {
    const title = this.scene.steps[step]?.title;
    const leave = leaveOpacity(t, motion);
    return this.base(title !== undefined && leave > 0 ? [{ key: `title:${String(step)}`, step, text: title, opacity: leave }] : []);
  }

  createView(env: ViewEnv): SceneView<PlaceholderFrame> {
    return new PlaceholderView(this.scene, env);
  }
}

const BOX: Rect = { x: 0, y: 0, width: 420, height: 160 };

class PlaceholderView implements SceneView<PlaceholderFrame> {
  readonly element: SVGGElement;
  readonly world: SVGGElement;
  readonly content: SVGGElement;

  constructor(scene: SceneBase, env: ViewEnv) {
    const doc = env.document;
    this.element = doc.createElementNS(SVG, "g") as SVGGElement;
    this.element.setAttribute("class", "rv-scene rv-placeholder");
    this.world = doc.createElementNS(SVG, "g") as SVGGElement;
    this.element.appendChild(this.world);
    this.content = doc.createElementNS(SVG, "g") as SVGGElement;
    this.world.appendChild(this.content);
    const rect = doc.createElementNS(SVG, "rect");
    rect.setAttribute("x", "0");
    rect.setAttribute("y", "0");
    rect.setAttribute("width", String(BOX.width));
    rect.setAttribute("height", String(BOX.height));
    rect.setAttribute("rx", "14");
    rect.setAttribute("class", "rv-placeholder-box");
    this.content.appendChild(rect);
    const title = doc.createElementNS(SVG, "text");
    title.setAttribute("x", String(BOX.width / 2));
    title.setAttribute("y", "70");
    title.setAttribute("class", "rv-placeholder-title");
    title.textContent = scene.title;
    this.content.appendChild(title);
    const note = doc.createElementNS(SVG, "text");
    note.setAttribute("x", String(BOX.width / 2));
    note.setAttribute("y", "100");
    note.setAttribute("class", "rv-placeholder-note");
    note.textContent = `The ${scene.template} template is not available in this build.`;
    this.content.appendChild(note);
  }

  bounds(): Framing {
    return { rect: { ...BOX }, scale: 1 };
  }

  anchor(): Rect | undefined {
    return undefined;
  }

  obstacles(): Obstacles {
    return { rects: [{ ...BOX }], lines: [] };
  }

  fits(): boolean {
    return true;
  }

  draw(): void {}

  destroy(): void {
    this.element.remove();
  }
}
