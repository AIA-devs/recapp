import { loopPhase } from "../../core/object-frames.js";
import type { IssueSink, PathPart } from "../../core/issues.js";
import type { SceneObject } from "../../core/objects.js";
import type { AnyState, ItemFacts, SelectionAt } from "../../core/selection.js";
import type { Cover, Measure, Rect, Shape, ViewEnv } from "../../core/template.js";
import type { ActionSeed } from "../../core/timeline.js";
import { make, translate } from "../../render/svg.js";
import { checkAnatomyContent, checkAnatomyEntries, checkAnatomyWarnings } from "../anatomy/check.js";
import { AnatomyDraw } from "../anatomy/draw.js";
import { AnFacts } from "../anatomy/facts.js";
import { reportAnatomyInside, parseAnatomyInside } from "../anatomy/host.js";
import { layoutAnatomy } from "../anatomy/layout.js";
import { ANATOMY_KINDS } from "../anatomy/limits.js";
import { ESTIMATE_METRICS } from "../anatomy/metrics.js";
import { AN_TYPES, AnModel } from "../anatomy/model.js";
import { normaliseContent } from "../anatomy/normalise.js";
import { anatomyFacts, anatomyLabel, anatomyOrder, anatomyRegion, anatomyShapes } from "../anatomy/select.js";
import { skeletonOf } from "../anatomy/sizes.js";
import { AnInstance, anSeeds, paintAnatomy, settledPaint, type AnFields } from "../anatomy/state.js";
import type { Inside, InsideDraw, InsideKit, InsideLayout, InsidePaint, PaintAt, Placing, SettledAt } from "./inside.js";
import type { GwFrame } from "./frame.js";
import type { OpenGeo } from "./layout.js";
import type { GwLasting, GwState } from "./state.js";
import type { GwInside, GwStep } from "./types.js";

export class AnatomyInside implements Inside {
  readonly template = "anatomy" as const;
  readonly kinds = ANATOMY_KINDS;
  readonly outer: readonly string[];

  constructor(
    readonly holder: string,
    readonly instance: AnInstance,
  ) {
    this.outer = [instance.model.wholeId];
  }

  objects(): SceneObject[] {
    return [...this.instance.model.index.objects.values()];
  }

  fold(lasting: GwLasting): GwLasting {
    return lasting;
  }

  seeds(step: GwStep, order: (id: string) => number): ActionSeed[] {
    return anSeeds(this.instance.model, step as AnFields, order);
  }

  layout(measure: Measure, steps: readonly GwStep[]): InsideLayout {
    const anatomy = layoutAnatomy(this.instance, new AnFacts(this.instance.model, steps), measure);
    return { anatomy, formula: null, width: anatomy.size.width, height: anatomy.size.height };
  }

  estimate(steps: readonly GwStep[]): { w: number; h: number } {
    const picture = skeletonOf(this.instance, new AnFacts(this.instance.model, steps), ESTIMATE_METRICS).picture;
    return { w: picture.w, h: picture.h };
  }

  paint(at: PaintAt): InsidePaint {
    const side = (state: GwState, step: number) => ({ lasting: this.instance.lasting(step), drawn: state.drawn });
    return { template: "anatomy", paint: paintAnatomy(this.instance.model, side(at.prev, at.step - 1), side(at.cur, at.step), at.timeline, at.t, at.motion) };
  }

  settled(at: SettledAt): InsidePaint {
    const previous = at.previous ? { lasting: this.instance.lasting(at.step - 1), drawn: at.previous.drawn } : null;
    return { template: "anatomy", paint: settledPaint(this.instance.model, previous, { lasting: this.instance.lasting(at.step), drawn: at.state.drawn }, at.t, at.motion, at.momentary) };
  }

  draw(doc: Document, parent: Element, geo: OpenGeo, env: ViewEnv, hatch: string): InsideDraw | null {
    const layout = geo.anatomy;
    if (!layout) return null;
    const picture = make(doc, "g", { transform: translate(geo.inside.x, geo.inside.y) }, parent);
    const drawing = new AnatomyDraw(doc, picture, layout, this.instance.model, env, hatch);
    return {
      draw: (frame: GwFrame) => {
        const paint = frame.insides.get(this.holder);
        if (paint?.template === "anatomy") drawing.draw({ objects: frame.objects, paint: paint.paint, phase: loopPhase(frame.t, frame.motion) });
      },
      covers: (at: Placing): Cover[] => drawing.covers(at),
    };
  }

  label(id: string, state: AnyState): string {
    return anatomyLabel(this.instance.model, this.instance, state, id);
  }

  facts(id: string, at: SelectionAt, prevDrawn: ReadonlySet<string> | null): ItemFacts | undefined {
    return anatomyFacts(this.instance.model, this.instance, id, { step: at.step, objects: at.state.objects, drawn: at.drawn, prevDrawn }, at.label);
  }

  order(drawn: ReadonlySet<string>): string[] {
    return anatomyOrder(this.instance.model, drawn);
  }

  region(geo: OpenGeo, id: string): Rect | undefined {
    return geo.anatomy ? anatomyRegion(geo.anatomy, this.instance.model, id) : undefined;
  }

  shapes(geo: OpenGeo, drawn: ReadonlySet<string>, place: (rect: Rect) => Rect, k: number): Shape[] {
    return geo.anatomy ? anatomyShapes(geo.anatomy, this.instance.model, drawn, place, k) : [];
  }

  obstructs(id: string): boolean {
    const kind = this.instance.model.kindOf(id);
    return kind !== undefined && kind !== "whole" && kind !== "figure" && kind !== "term";
  }
}

function instancesOf(insides: readonly Inside[]): AnInstance[] {
  return insides.filter((inside): inside is AnatomyInside => inside instanceof AnatomyInside).map((inside) => inside.instance);
}

function checkContent(inside: GwInside, sink: IssueSink, at: PathPart[]): void {
  const raw = inside as Record<string, unknown>;
  if (reportAnatomyInside(raw, sink, at)) checkAnatomyContent(normaliseContent(raw), sink, at, true);
}

export const anatomyKit: InsideKit = {
  name: "anatomy",
  types: AN_TYPES.filter((type) => type.name !== "ghost"),
  open: (inside, holder, base, steps) => {
    const content = parseAnatomyInside(inside as Record<string, unknown>);
    return content ? new AnatomyInside(holder, new AnInstance(new AnModel(content, { base, holder }), steps)) : null;
  },
  checkContent,
  checkEntries: (insides, steps, sink) => checkAnatomyEntries(instancesOf(insides).map((instance) => instance.model), steps, sink),
  checkWarnings: (insides, steps, states, sink) => checkAnatomyWarnings(instancesOf(insides), steps, states, sink),
};
