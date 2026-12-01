import type { CameraRegion } from "../../core/frame.js";
import type { Cover, Framing, Obstacles, Rect, SceneView, Shape, ViewAt, ViewEnv } from "../../core/template.js";
import { inflate, union, type Point } from "../../layout/geometry.js";
import { LineView, type LineRoute } from "../../render/line.js";
import { make } from "../../render/svg.js";
import { BOX, computeBmLayout, type BmLayout, type LinkBox } from "./layout.js";
import type { BmEngine } from "./engine.js";
import { lengthOf, segsOf } from "./geometry.js";
import type { BmFrame } from "./frame.js";
import type { BmModel } from "./model.js";
import { BracketView, BranchView, ChipView, CommitView, grown, type Layers } from "./parts.js";
import type { BmState } from "./state.js";
import type { BmBranch, LinkKind } from "./types.js";

const CAMERA_ROOM = 8;
const ANCHOR_ROOM = 4;
const STYLES: Record<LinkKind, string> = { landed: "sync", replaced: "async", related: "data" };

function routeOf(box: LinkBox, label: Rect | null): LineRoute {
  const cubics = segsOf(box.points).map((seg) => {
    const lerp = (k: number) => ({ x: seg.a.x + (seg.b.x - seg.a.x) * k, y: seg.a.y + (seg.b.y - seg.a.y) * k });
    return [seg.a, lerp(1 / 3), lerp(2 / 3), seg.b] as [Point, Point, Point, Point];
  });
  const longest = segsOf(box.points).reduce((best, seg) => (lengthOf([seg.a, seg.b]) > lengthOf([best.a, best.b]) ? seg : best));
  return { segments: cubics, mid: box.mid, axis: Math.abs(longest.a.y - longest.b.y) < 1e-6 ? "horizontal" : "vertical", label, labelAside: label, end: box.tip.at, endDirection: { x: box.tip.dx, y: 0 }, start: box.points[0] as Point };
}

export class BmView implements SceneView<BmFrame> {
  readonly element: SVGGElement;
  readonly world: SVGGElement;
  readonly content: SVGGElement;
  readonly layout: BmLayout;
  private readonly model: BmModel;
  private readonly branches = new Map<string, BranchView>();
  private readonly commits = new Map<string, CommitView>();
  private readonly chips = new Map<string, ChipView>();
  private readonly brackets = new Map<string, BracketView>();
  private readonly links = new Map<string, LineView>();
  private readonly obstacleCache = new Map<number, Obstacles>();
  private readonly forks: { id: string; base: string; first: string; head: number; full: number }[] = [];
  private readonly titled: boolean;

  constructor(
    readonly engine: BmEngine,
    readonly env: ViewEnv,
  ) {
    const doc = env.document;
    const model = engine.model;
    this.model = model;
    this.titled = model.scene.steps.some((step) => step.title !== undefined);
    this.layout = computeBmLayout(model, engine.states, env.measure);
    const layout = this.layout;
    this.element = make(doc, "g", { class: "rv-scene rv-bm" });
    this.world = make(doc, "g", { class: "rv-world" }, this.element);
    this.content = make(doc, "g", { class: "rv-content" }, this.world);
    const layers: Layers = { lines: make(doc, "g", {}, this.content), bodies: make(doc, "g", {}, this.content), texts: make(doc, "g", {}, this.content) };
    const linkLayer = make(doc, "g", {}, layers.lines);
    for (const branch of model.branches) {
      const cell = layout.cells.get(branch.id);
      if (!cell) continue;
      const stretches = new Map<string, readonly Point[]>();
      for (const other of model.branches) {
        const fork = layout.forks.get(other.id);
        const base = layout.dots.get(other.base ?? "");
        const first = other.commits[0];
        if (!fork || !first || !base || layout.lanes[base.lane]?.id !== branch.id) continue;
        stretches.set(`fork:${other.id}`, fork.slice(0, 2));
        this.forks.push({ id: other.id, base: branch.id, first: first.id, head: lengthOf(fork.slice(0, 2)), full: lengthOf(fork) });
      }
      branch.commits.forEach((commit, i) => {
        const seg = layout.stretches.get(commit.id);
        const fork = i === 0 ? layout.forks.get(branch.id) : undefined;
        if (fork) stretches.set(commit.id, fork.slice(1));
        else if (seg) stretches.set(commit.id, [seg.a, seg.b]);
      });
      this.branches.set(branch.id, new BranchView(doc, layers, branch.id, cell, layout.counters.get(branch.id), model.laneOf(branch.id) === 0, stretches, env));
    }
    for (const id of model.commitIds()) {
      const box = layout.dots.get(id);
      const commit = model.commitOf(id);
      if (box && commit) this.commits.set(id, new CommitView(doc, layers, id, box, commit.count, layout.merges.get(id), model.shaOf(id), env));
    }
    for (const chip of model.chips) {
      const rect = layout.chips.get(chip.id);
      if (rect) this.chips.set(chip.id, new ChipView(doc, layers, chip.id, rect, chip, env));
    }
    for (const bracket of model.brackets) {
      const box = layout.brackets.get(bracket.id);
      if (box) this.brackets.set(bracket.id, new BracketView(doc, layers, bracket.id, box, env));
    }
    for (const link of model.links) {
      const box = layout.links.get(link.id);
      if (!box) continue;
      const label = box.label;
      const full = label ? { ...label, x: label.x - BOX.markRoom, width: label.width + BOX.markRoom } : null;
      const labelBox = label ? { markRoom: BOX.markRoom, textWidth: label.width } : undefined;
      this.links.set(link.id, new LineView(doc, linkLayer, link.id, routeOf(box, full), STYLES[link.kind], labelBox, env, "rv-edge rv-bm-link"));
    }
  }

  fits(): boolean {
    return true;
  }

  private state(step: number): BmState {
    return this.engine.state(Math.min(this.engine.stepCount - 1, Math.max(-1, step)));
  }

  private rowOf(branch: BmBranch): Rect | undefined {
    const lane = this.layout.lanes[this.model.laneOf(branch.id)];
    const cell = this.layout.cells.get(branch.id);
    if (!lane || !cell) return undefined;
    return { x: cell.rect.x, y: lane.top, width: this.layout.headX + this.layout.headColumn - cell.rect.x, height: lane.height - BOX.trail };
  }

  private regionOf(id: string): Rect | undefined {
    const layout = this.layout;
    const type = this.model.typeOf(id);
    if (type === "branch") {
      const branch = this.model.branchOf(id);
      return branch ? this.rowOf(branch) : undefined;
    }
    if (type === "commit") {
      const box = layout.dots.get(id);
      if (!box) return undefined;
      const label = this.commits.get(id)?.labelRect() ?? box.label;
      return union([box.rect, ...(label.width > 0 ? [label] : []), ...(box.sha ? [box.sha] : [])]);
    }
    if (type === "chip") return layout.chips.get(id);
    if (type === "bracket") {
      const box = layout.brackets.get(id);
      return box ? union([{ x: box.x1, y: box.tickTop, width: box.x2 - box.x1, height: box.lineY - box.tickTop }, this.brackets.get(id)?.labelRect() ?? box.label]) : undefined;
    }
    if (type === "link") {
      const box = layout.links.get(id);
      if (!box) return undefined;
      const xs = box.points.map((p) => p.x);
      const ys = box.points.map((p) => p.y);
      const line = { x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys) };
      return union([line, ...(box.label ? [box.label] : [])]);
    }
    return undefined;
  }

  private textRects(state: BmState): Rect[] {
    const out: Rect[] = [];
    for (const entry of this.layout.texts) {
      if (!state.drawn.has(entry.id)) continue;
      if (entry.part === "counters" && state.moment.counters.get(entry.id) == null) continue;
      out.push(entry.rect);
    }
    for (const [id, box] of this.layout.dots) if (state.drawn.has(id)) out.push(box.rect);
    return out;
  }

  private lift(rect: Rect, state: BmState): Rect {
    if (!this.titled) return rect;
    const above = this.textRects(state).filter((other) => other.y < rect.y);
    return above.length === 0 ? rect : union([rect, ...above]);
  }

  bounds(region: CameraRegion, at: ViewAt<BmFrame>): Framing {
    if (region.kind !== "ids") return { rect: this.layout.bounds, scale: 1 };
    const rects = region.ids.flatMap((id) => {
      const rect = this.regionOf(id);
      return rect ? [rect] : [];
    });
    if (rects.length === 0) return this.bounds({ kind: "all" }, at);
    return { rect: this.lift(inflate(union(rects), CAMERA_ROOM), this.state(at.step)), scale: 1 };
  }

  anchor(id: string): Rect | undefined {
    const layout = this.layout;
    const type = this.model.typeOf(id);
    if (type === "branch") {
      const view = this.branches.get(id);
      return view ? inflate(view.nameRect(), ANCHOR_ROOM) : undefined;
    }
    if (type === "commit") {
      const rect = layout.dots.get(id)?.rect;
      const label = this.commits.get(id)?.labelRect();
      return rect && label && label.width > 1 ? union([rect, label]) : rect;
    }
    if (type === "chip") return layout.chips.get(id);
    if (type === "bracket") return this.brackets.get(id)?.labelRect();
    if (type === "link") {
      const box = layout.links.get(id);
      return box ? (box.label ?? { x: box.mid.x - 4, y: box.mid.y - 4, width: 8, height: 8 }) : undefined;
    }
    return undefined;
  }

  obstacles(step: number): Obstacles {
    const known = this.obstacleCache.get(step);
    if (known) return known;
    const state = this.state(step);
    const lines: Point[][] = [];
    for (const entry of this.layout.lines) if (state.drawn.has(entry.id)) lines.push([entry.seg.a, entry.seg.b]);
    const out = { rects: this.textRects(state).map((rect) => inflate(rect, 1)), lines };
    this.obstacleCache.set(step, out);
    return out;
  }

  draw(frame: BmFrame): void {
    const whole = frame.motion === "reduced";
    const cur = frame.step >= 0 ? this.engine.state(frame.step) : null;
    const prev = frame.step >= 0 ? this.engine.state(frame.step - 1) : null;
    const growths = new Map<string, Map<string, number>>();
    for (const id of this.branches.keys()) {
      const branch = this.model.branchOf(id);
      growths.set(id, branch ? this.growth(branch, frame, cur, prev, whole) : new Map());
    }
    for (const fork of this.forks) {
      const own = growths.get(fork.id);
      const share = own?.get(fork.first);
      if (!own || share === undefined) continue;
      const reached = share * fork.full;
      const clamp = (value: number) => Math.min(1, Math.max(0, value));
      growths.get(fork.base)?.set(`fork:${fork.id}`, whole ? share : clamp(reached / fork.head));
      if (!whole) own.set(fork.first, clamp((reached - fork.head) / (fork.full - fork.head)));
    }
    for (const [id, view] of this.branches) view.draw(frame.objects.get(id), growths.get(id) ?? new Map(), frame.counters.get(id), whole);
    for (const [id, view] of this.commits) {
      const visible = frame.objects.get(id)?.visible ?? 0;
      view.draw(frame.objects.get(id), whole ? visible : grown(visible), whole);
    }
    for (const [id, view] of this.chips) view.draw(frame.objects.get(id));
    for (const [id, view] of this.brackets) view.draw(frame.objects.get(id));
    for (const [id, view] of this.links) {
      const f = frame.objects.get(id);
      if (f) view.draw(f, 0);
    }
  }

  private growth(branch: BmBranch, frame: BmFrame, cur: BmState | null, prev: BmState | null, whole: boolean): Map<string, number> {
    const out = new Map<string, number>();
    const bf = frame.objects.get(branch.id);
    const along = (visible: number) => (whole ? visible : grown(visible));
    if (bf?.entering && cur && prev) {
      const parts = branch.commits.flatMap((commit, i) => {
        const points = i === 0 ? this.layout.forks.get(branch.id) : this.layout.stretches.has(commit.id) ? [this.layout.stretches.get(commit.id)?.a as Point, this.layout.stretches.get(commit.id)?.b as Point] : undefined;
        return points && (cur.drawn.has(commit.id) || prev.drawn.has(commit.id)) ? [{ id: commit.id, length: lengthOf(points) }] : [];
      });
      const total = parts.reduce((sum, part) => sum + part.length, 0);
      let reached = along(bf.visible) * total;
      for (const part of parts) {
        out.set(part.id, whole ? bf.visible : part.length <= 0 ? 1 : Math.min(1, Math.max(0, reached / part.length)));
        reached -= part.length;
      }
      return out;
    }
    for (const commit of branch.commits) out.set(commit.id, along(frame.objects.get(commit.id)?.visible ?? 0));
    return out;
  }

  covers(): readonly Cover[] {
    const out: Cover[] = [];
    for (const view of this.branches.values()) out.push(...view.covers());
    for (const view of this.commits.values()) out.push(...view.covers());
    for (const view of this.chips.values()) out.push(...view.covers());
    for (const view of this.brackets.values()) out.push(...view.covers());
    for (const view of this.links.values()) out.push(...view.covers());
    return out;
  }

  shapes(at: ViewAt<BmFrame>): Shape[] {
    const state = this.state(at.step);
    const layout = this.layout;
    const out: Shape[] = [];
    for (const [id, cell] of layout.cells) if (state.drawn.has(id)) out.push({ id, form: "inset", rect: union([cell.rect, this.branches.get(id)?.nameRect() ?? cell.name]) });
    for (const [id, box] of layout.dots) if (state.drawn.has(id)) out.push({ id, form: "body", rect: box.rect, radius: BOX.dot });
    for (const [id, rect] of layout.chips) if (state.drawn.has(id)) out.push({ id, form: "body", rect, radius: rect.height / 2 });
    for (const [id, box] of layout.brackets) {
      if (!state.drawn.has(id)) continue;
      out.push({ id, form: "line", points: [{ x: box.x1, y: box.lineY }, { x: (box.x1 + box.x2) / 2, y: box.lineY }, { x: box.x2, y: box.lineY }], areas: [inflate(this.brackets.get(id)?.labelRect() ?? box.label, 2)] });
    }
    for (const [id, box] of layout.links) {
      if (state.drawn.has(id)) out.push({ id, form: "line", points: box.points, areas: box.label ? [inflate(box.label, 2)] : [] });
    }
    return out;
  }

  destroy(): void {
    this.element.remove();
  }
}
