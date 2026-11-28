import { motionCurve } from "../core/curve.js";
import type { CameraRegion, Motion } from "../core/frame.js";
import { PICTURE } from "../core/picture.js";
import { placeAt, placeKey, type Place } from "../core/place.js";
import type { Program, ProgramScene } from "../core/program.js";
import {
  atFor,
  buildPayload,
  elementOf,
  reachableOpen,
  payloadKey,
  sameSet,
  scopeAt,
  selectedElement,
  type Resolved,
  type SelectedElement,
  type SelectionPayload,
  type SelectionScope,
  type SelectionSource,
  type ViewOpening,
} from "../core/selection.js";
import type { Measure, Rect, SceneView, Shape, Spot, TemplateFrame, ViewAt } from "../core/template.js";
import type { StepTimeline } from "../core/timeline.js";
import { Marquee, screenRect, shapeBox, SIGN, SignLayer, Tip, type SignEntry } from "../render/signs.js";
import { fitView, interpolateView, toScreen, viewTransform, type CameraView, type Viewport } from "./camera.js";

export type InteractKind = "select" | "pan" | "zoom" | "open";

export const VIEW_MS = 400;
export const OPEN_MS = 800;
export const HOVER_MS = 400;
const ZOOM_OUT = 0.5;
const KEEP_VISIBLE = 80;

export interface PointOptions {
  text?: string;
  zoom?: boolean;
}

export type Hit = { kind: "object"; id: string } | { kind: "back" } | null;

export interface NotePlace {
  dx: number;
  dy: number;
  width: number;
  height: number;
}

export interface ViewerHooks {
  placeNote(text: string, anchor: Rect, view: SceneView, step: number, camera: CameraView, viewport: Viewport, size?: { width: number; height: number }): NotePlace;
  emitSelect(payload: SelectionPayload | null): void;
  emitPlace(place: Place | null): void;
  emitInteract(kind: InteractKind): void;
  emitError(error: Error): void;
  invalidate(): void;
}

type CameraTarget = { kind: "step" } | { kind: "view"; view: CameraView } | { kind: "region"; region: CameraRegion };

interface CameraMove {
  from: CameraView;
  to: CameraTarget;
  start: number | null;
  duration: number;
}

interface OpenMove {
  from: string | null;
  start: number | null;
  offset: number;
  duration: number;
}

interface Drawn {
  view: SceneView;
  at: ViewAt;
  camera: CameraView;
  viewport: Viewport;
  shapes: Shape[] | null;
}

function centre(viewport: Viewport): Spot {
  return { x: viewport.width / 2, y: viewport.top + (viewport.height - viewport.top) / 2 };
}

export function toWorld(view: CameraView, viewport: Viewport, x: number, y: number): Spot {
  const t = viewTransform(view, viewport);
  return { x: (x - t.x) / t.scale, y: (y - t.y) / t.scale };
}

function distanceToPolyline(p: Spot, points: readonly Spot[]): number {
  let best = Infinity;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1] as Spot;
    const b = points[i] as Spot;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = dx * dx + dy * dy;
    const k = len > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
    best = Math.min(best, Math.hypot(p.x - (a.x + dx * k), p.y - (a.y + dy * k)));
  }
  return best;
}

function inside(p: Spot, r: Rect): boolean {
  return p.x >= r.x && p.x <= r.x + r.width && p.y >= r.y && p.y <= r.y + r.height;
}

function encloses(outer: Rect, inner: Rect): boolean {
  return inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;
}

export class Viewer {
  private selection: string[] = [];
  private emitted = "null";
  private placed = "null";
  private pathMoved = false;
  private hover: { id: string; since: number } | null = null;
  private backHot = false;
  private focus: string | null = null;
  private focusShown = false;
  private pointing: { ids: string[]; text: string | null } | null = null;
  private pointOpened: { before: string | null | undefined } | null = null;
  private open: string | null | undefined = undefined;
  private openMove: OpenMove | null = null;
  private move: CameraMove | null = null;
  private last: Drawn | null = null;
  private signs: SignLayer | null = null;
  private signsView: SceneView | null = null;
  private readonly marquee: Marquee;
  private readonly noteTip: Tip;
  private readonly pointTip: Tip;
  private marqueeRect: Rect | null = null;
  private pointPlace: { key: string; place: NotePlace } | null = null;
  private notePlace: { key: string; place: NotePlace } | null = null;
  onSelect: ((element: SelectedElement) => void) | null = null;

  constructor(
    private readonly program: Program,
    private readonly step: () => number,
    private readonly now: () => number,
    private readonly motion: () => Motion,
    private readonly hooks: ViewerHooks,
    readonly interactive: boolean,
    private readonly doc: Document,
    private readonly signParent: Element,
    tipParent: Element,
    measure: Measure,
    private readonly idPrefix = "rv",
  ) {
    this.marquee = new Marquee(doc, tipParent);
    this.noteTip = new Tip(doc, tipParent, measure, "note");
    this.pointTip = new Tip(doc, tipParent, measure, "point");
    this.placed = placeKey(this.openPlace());
  }

  private where(): { entry: ProgramScene; local: number } {
    const n = this.step();
    return { entry: this.program.sceneOf(n), local: n >= 0 ? this.program.at(n).step : -1 };
  }

  private source(): SelectionSource | undefined {
    return this.where().entry.engine.selection;
  }

  private scope(open = this.open): SelectionScope | null {
    const { entry, local } = this.where();
    const source = entry.engine.selection;
    if (!source) return null;
    return scopeAt(entry.scene, source, { index: this.step(), step: local, sceneNumber: entry.index + 1, sceneCount: this.program.scenes.length }, open);
  }

  drawnIds(): ReadonlySet<string> {
    return this.scope()?.drawn ?? new Set();
  }

  tabOrder(): string[] {
    const scope = this.scope();
    return scope ? scope.source.order(scope.drawn) : [];
  }

  private effectiveOpen(): string | null {
    const drill = this.source()?.drill;
    if (!drill) return null;
    return this.open !== undefined ? this.open : drill.open(this.where().local);
  }

  payload(): SelectionPayload | null {
    const scope = this.scope();
    return scope ? buildPayload(scope, this.selection) : null;
  }

  selected(): readonly string[] {
    return this.selection;
  }

  openPlace(): Place | null {
    const { entry, local } = this.where();
    const open = this.pointOpened ? this.pointOpened.before : this.open;
    return placeAt(entry.scene, entry.engine.selection, { index: this.step(), step: local, sceneNumber: entry.index + 1, sceneCount: this.program.scenes.length }, open);
  }

  private sync(): void {
    const payload = this.payload();
    const key = payloadKey(payload);
    if (key !== this.emitted) {
      this.emitted = key;
      this.hooks.emitSelect(payload);
    }
    const place = this.openPlace();
    const where = placeKey(place);
    if (where === this.placed) return;
    this.placed = where;
    this.hooks.emitPlace(place);
  }

  private openKey(): string {
    return JSON.stringify(this.scope()?.openPath ?? []);
  }

  private prune(): void {
    if (this.last) this.last.shapes = null;
    const drawn = this.drawnIds();
    this.selection = this.selection.filter((id) => drawn.has(id));
    if (this.hover && !drawn.has(this.hover.id)) this.hover = null;
    if (this.focus !== null && !drawn.has(this.focus)) this.focus = null;
  }

  private known(id: unknown): id is string {
    if (typeof id !== "string") return false;
    const scope = this.scope();
    return scope !== null && scope.source.state(scope.step, id).objects.has(id);
  }

  private resolve(ids: readonly unknown[], drawn: ReadonlySet<string>): Resolved {
    const out: Resolved = { applied: [], skipped: [] };
    for (const id of ids) {
      if (!this.known(id)) out.skipped.push({ id: String(id), reason: "unknown" });
      else if (!drawn.has(id)) out.skipped.push({ id, reason: "hidden" });
      else if (!out.applied.includes(id)) out.applied.push(id);
    }
    return out;
  }

  discard(): void {
    this.pathMoved = false;
    this.pointing = null;
    this.pointOpened = null;
    this.open = undefined;
    this.openMove = null;
    this.move = null;
    this.marqueeRect = null;
  }

  private endHover(): void {
    if (!this.hover) return;
    this.hover = null;
    this.hooks.invalidate();
  }

  hovered(): string | null {
    return this.hover?.id ?? null;
  }

  afterStep(sceneChanged: boolean): void {
    this.endHover();
    if (sceneChanged) {
      this.selection = [];
      this.focus = null;
    }
    this.prune();
    this.sync();
  }

  relayout(): void {
    if (this.move?.to.kind === "view") this.move = null;
    this.pointPlace = null;
    this.notePlace = null;
    if (this.last) this.last.shapes = null;
  }

  returnToStep(): void {
    this.pointing = null;
    this.pointOpened = null;
    if (this.open !== undefined) {
      const from = this.effectiveOpen();
      this.open = undefined;
      this.beginOpening(from, this.effectiveOpen(), VIEW_MS);
      this.prune();
      this.sync();
    }
    if (this.move) this.moveCamera({ kind: "step" });
    this.hooks.invalidate();
  }

  private progress(move: OpenMove): number {
    if (this.motion() === "reduced") return 1;
    return move.start === null ? move.offset : Math.min(1, move.offset + (this.now() - move.start) / move.duration);
  }

  private beginOpening(from: string | null, to: string | null, duration = OPEN_MS): number {
    const running = this.openMove;
    const offset = running && from !== to && running.from === to ? Math.max(0, 1 - this.progress(running)) : 0;
    this.openMove = { from, start: null, offset, duration };
    this.endHover();
    return (1 - offset) * duration;
  }

  private setOpen(open: string | null, camera: CameraTarget): void {
    const from = this.effectiveOpen();
    this.open = open;
    const duration = from !== open ? this.beginOpening(from, open) : VIEW_MS;
    this.prune();
    this.sync();
    this.moveCamera(camera, duration);
  }

  private moveCamera(to: CameraTarget, duration = VIEW_MS): void {
    const from = this.last?.camera ?? null;
    if (!from) {
      this.move = to.kind === "step" ? null : { from: { cx: 0, cy: 0, zoom: 1 }, to, start: null, duration: 0 };
      this.hooks.invalidate();
      return;
    }
    this.move = { from, to, start: null, duration: this.motion() === "reduced" ? 0 : duration };
    this.hooks.invalidate();
  }

  steering(): boolean {
    return this.move !== null;
  }

  opening(): ViewOpening | null {
    if (!this.source()?.drill) return null;
    if (this.open === undefined && !this.openMove) return null;
    const to = this.effectiveOpen();
    let p = 1;
    let from = to;
    if (this.openMove) {
      if (this.openMove.start === null) this.openMove.start = this.now();
      p = this.progress(this.openMove);
      from = this.openMove.from;
      if (p >= 1) this.openMove = null;
    }
    return { from, to, p };
  }

  frame(entry: ProgramScene, local: number, t: number, timeline: StepTimeline, motion: Motion): TemplateFrame {
    const opening = this.opening();
    const drill = entry.engine.selection?.drill;
    if (opening && drill) return drill.frame(local, t, timeline, motion, opening);
    return entry.engine.frame(local, t, timeline, motion);
  }

  camera(stepCamera: CameraView, view: SceneView, at: ViewAt, viewport: Viewport): CameraView {
    const move = this.move;
    if (!move) return stepCamera;
    if (move.start === null) move.start = this.now();
    const target = move.to.kind === "view" ? move.to.view : move.to.kind === "region" ? fitView(view.bounds(move.to.region, at), viewport) : stepCamera;
    const p = move.duration > 0 ? Math.min(1, (this.now() - move.start) / move.duration) : 1;
    if (p >= 1) {
      if (move.to.kind === "step") this.move = null;
      else {
        move.from = target;
        move.duration = 0;
      }
      return target;
    }
    return interpolateView(move.from, target, motionCurve(p), viewport);
  }

  busy(): boolean {
    const now = this.now();
    if (this.openMove || (this.move && this.move.duration > 0)) return true;
    return this.hover !== null && now - this.hover.since < HOVER_MS + 20;
  }

  private shapes(): Shape[] {
    const last = this.last;
    if (!last) return [];
    if (!last.shapes) {
      const drawn = this.drawnIds();
      last.shapes = (last.view.shapes?.(last.at) ?? []).filter((shape) => drawn.has(shape.id));
    }
    return last.shapes;
  }

  private toScreen(): ((p: Spot) => Spot) | null {
    const last = this.last;
    if (!last) return null;
    return (p) => toScreen(last.camera, last.viewport, p.x, p.y);
  }

  spotOf(id: string): Spot | null {
    const project = this.toScreen();
    if (!project) return null;
    const hits = (p: Spot) => {
      const hit = this.hit(p.x, p.y);
      return hit?.kind === "object" && hit.id === id;
    };
    for (const shape of this.shapes()) {
      if (shape.id !== id) continue;
      if (shape.form === "line") {
        const points = shape.points.map(project);
        const mid = points[Math.floor(points.length / 2)];
        if (mid && hits(mid)) return mid;
        continue;
      }
      const r = screenRect(shape.rect, project);
      const c = { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      if (hits(c)) return c;
      for (let y = r.y + 2; y < r.y + r.height; y += 4) for (let x = r.x + 2; x < r.x + r.width; x += 4) if (hits({ x, y })) return { x, y };
    }
    return null;
  }

  backSpot(): Spot | null {
    return this.backCentre();
  }

  private backCentre(): Spot | null {
    const last = this.last;
    const project = this.toScreen();
    if (!this.interactive || !last || !project || !last.view.back) return null;
    const anchor = last.view.back(last.at);
    return anchor ? SignLayer.backCentre(project(anchor)) : null;
  }

  hit(x: number, y: number): Hit {
    const back = this.backCentre();
    if (back && Math.hypot(x - back.x, y - back.y) <= SIGN.hit.back) return { kind: "back" };
    const project = this.toScreen();
    if (!project) return null;
    const p = { x, y };
    const shapes = this.shapes();
    for (let i = shapes.length - 1; i >= 0; i--) {
      const shape = shapes[i] as Shape;
      if (shape.form === "line") {
        if (distanceToPolyline(p, shape.points.map(project)) <= SIGN.hit.line || shape.areas.some((area) => inside(p, screenRect(area, project)))) return { kind: "object", id: shape.id };
        continue;
      }
      const r = screenRect(shape.rect, project);
      const pad = shape.form === "body" ? SIGN.hit.body : 0;
      if (inside(p, { x: r.x - pad, y: r.y - pad, width: r.width + 2 * pad, height: r.height + 2 * pad })) return { kind: "object", id: shape.id };
    }
    return null;
  }

  enclosed(rect: Rect): string[] {
    const project = this.toScreen();
    if (!project) return [];
    const verdict = new Map<string, boolean>();
    for (const shape of this.shapes()) verdict.set(shape.id, (verdict.get(shape.id) ?? true) && encloses(rect, shapeBox(shape, project)));
    const ids = [...verdict].filter(([, inner]) => inner).map(([id]) => id);
    const order = this.tabOrder();
    return order.filter((id) => ids.includes(id));
  }

  isOpenable(id: string): boolean {
    const drill = this.source()?.drill;
    if (!drill?.openable(id)) return false;
    return !(this.scope()?.openPath ?? []).includes(id);
  }

  canGoBack(): boolean {
    return this.effectiveOpen() !== null;
  }

  begin(): string[] {
    this.pathMoved = false;
    return [...this.selection];
  }

  finish(before: readonly string[], kind: InteractKind): void {
    this.hooks.emitInteract(kind);
    const moved = this.pathMoved;
    this.pathMoved = false;
    const after = this.selection;
    if ((sameSet(before, after) && !moved) || after.length === 0 || !this.onSelect) return;
    const payload = this.payload();
    const id = elementOf(before, after, this.tabOrder());
    const element = payload && id !== null ? selectedElement(payload, id) : null;
    if (!element) return;
    try {
      this.onSelect(element);
    } catch (error) {
      this.hooks.emitError(error instanceof Error ? error : new Error(String(error)));
    }
  }

  clickObject(id: string, shift: boolean): void {
    if (!shift) this.selection = [id];
    else if (this.selection.includes(id)) this.selection = this.selection.filter((other) => other !== id);
    else this.selection = [...this.selection, id];
    this.sync();
    this.hooks.invalidate();
  }

  addAll(ids: readonly string[]): void {
    this.selection = [...this.selection, ...ids.filter((id) => !this.selection.includes(id))];
    this.sync();
    this.hooks.invalidate();
  }

  clear(): void {
    this.selection = [];
    this.sync();
    this.hooks.invalidate();
  }

  openInView(id: string): void {
    const path = this.openKey();
    this.pointOpened = null;
    this.setOpen(id, { kind: "region", region: { kind: "open", id } });
    if (this.openKey() !== path) this.pathMoved = true;
  }

  goBack(): boolean {
    const current = this.effectiveOpen();
    const drill = this.source()?.drill;
    if (current === null || !drill) return false;
    const holders = drill.holders(current);
    const parent = holders[holders.length - 1] ?? null;
    const path = this.openKey();
    this.pointOpened = null;
    this.setOpen(parent, parent !== null ? { kind: "region", region: { kind: "open", id: parent } } : { kind: "step" });
    if (this.openKey() !== path) this.pathMoved = true;
    return true;
  }

  hoverAt(hit: Hit): void {
    const id = hit?.kind === "object" ? hit.id : null;
    const hot = hit?.kind === "back";
    if (hot !== this.backHot) {
      this.backHot = hot;
      this.hooks.invalidate();
    }
    if ((this.hover?.id ?? null) === id) return;
    this.hover = id === null ? null : { id, since: this.now() };
    this.hooks.invalidate();
  }

  tab(backward: boolean): boolean {
    const order = this.tabOrder();
    const i = this.focus === null ? -1 : order.indexOf(this.focus);
    const next = backward ? (i < 0 ? order.length - 1 : i - 1) : i + 1;
    this.hooks.invalidate();
    if (next < 0 || next >= order.length) {
      this.focus = null;
      return false;
    }
    this.focus = order[next] ?? null;
    this.focusShown = true;
    return true;
  }

  focusEdge(last: boolean): void {
    const order = this.tabOrder();
    this.focus = (last ? order[order.length - 1] : order[0]) ?? null;
    this.focusShown = true;
    this.hooks.invalidate();
  }

  focused(): string | null {
    return this.focus;
  }

  blur(): void {
    this.focus = null;
    this.focusShown = false;
    this.hooks.invalidate();
  }

  showMarquee(rect: Rect | null): void {
    this.marqueeRect = rect;
    this.hooks.invalidate();
  }

  current(): CameraView | null {
    return this.last?.camera ?? null;
  }

  private limits(): { min: number; max: number; rect: Rect; viewport: Viewport } | null {
    const last = this.last;
    if (!last) return null;
    const all = last.view.bounds({ kind: "all" }, last.at);
    const fit = fitView(all, last.viewport);
    return { min: fit.zoom * ZOOM_OUT, max: PICTURE.maxScale / Math.max(1e-6, all.scale), rect: all.rect, viewport: last.viewport };
  }

  private place(view: CameraView): void {
    if (!Number.isFinite(view.cx) || !Number.isFinite(view.cy) || !Number.isFinite(view.zoom) || view.zoom <= 0) return;
    const limits = this.limits();
    let next = view;
    if (limits) {
      const zoom = Math.max(limits.min, Math.min(limits.max, view.zoom));
      const r = limits.rect;
      const hw = Math.max(0, limits.viewport.width / 2 - KEEP_VISIBLE) / zoom;
      const hh = Math.max(0, (limits.viewport.height - limits.viewport.top) / 2 - KEEP_VISIBLE) / zoom;
      const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
      next = { zoom, cx: clamp(view.cx, r.x - hw, r.x + r.width + hw), cy: clamp(view.cy, r.y - hh, r.y + r.height + hh) };
    }
    this.move = { from: next, to: { kind: "view", view: next }, start: this.now(), duration: 0 };
    this.hooks.invalidate();
  }

  panBy(dx: number, dy: number): void {
    const base = this.current();
    if (!base) return;
    this.place({ cx: base.cx - dx / base.zoom, cy: base.cy - dy / base.zoom, zoom: base.zoom });
  }

  zoomAt(x: number, y: number, factor: number): void {
    const base = this.current();
    const last = this.last;
    if (!base || !last) return;
    const limits = this.limits();
    const zoom = limits ? Math.max(limits.min, Math.min(limits.max, base.zoom * factor)) : base.zoom * factor;
    const world = toWorld(base, last.viewport, x, y);
    const c = centre(last.viewport);
    this.place({ cx: world.x - (x - c.x) / zoom, cy: world.y - (y - c.y) / zoom, zoom });
  }

  select(ids: readonly unknown[]): Resolved {
    const result = this.resolve(ids, this.drawnIds());
    this.selection = result.applied;
    this.sync();
    this.hooks.invalidate();
    return result;
  }

  point(ids: readonly unknown[], options: PointOptions): Resolved {
    const drill = this.source()?.drill;
    let drawn = this.drawnIds();
    if (drill) {
      const local = this.where().local;
      const opened = this.scope()?.openPath ?? [];
      for (const id of ids) {
        if (!this.known(id) || drawn.has(id)) continue;
        const holder = reachableOpen(this.source() as SelectionSource, local, id);
        if (holder === undefined || holder === null || !opened.every((node) => drill.holders(id).includes(node))) continue;
        if (!this.pointOpened) this.pointOpened = { before: this.open };
        const keep = this.pointOpened;
        this.setOpen(holder, { kind: "step" });
        this.pointOpened = keep;
        drawn = this.drawnIds();
        break;
      }
    }
    const result = this.resolve(ids, drawn);
    this.pointPlace = null;
    this.pointing = result.applied.length > 0 ? { ids: result.applied, text: typeof options.text === "string" && options.text !== "" ? options.text : null } : null;
    if (options.zoom === true && result.applied.length > 0) this.moveCamera({ kind: "region", region: { kind: "ids", ids: result.applied } });
    this.hooks.invalidate();
    return result;
  }

  openFromCode(id: unknown): Resolved {
    if (id === null) {
      const had = this.open !== undefined || this.pointOpened !== null || this.pointing !== null;
      const from = this.effectiveOpen();
      this.pointing = null;
      this.pointOpened = null;
      this.pointPlace = null;
      this.open = undefined;
      const duration = from !== this.effectiveOpen() ? this.beginOpening(from, this.effectiveOpen()) : VIEW_MS;
      this.prune();
      this.sync();
      if (had || this.move) this.moveCamera({ kind: "step" }, duration);
      return { applied: [], skipped: [] };
    }
    if (!this.known(id)) return { applied: [], skipped: [{ id: String(id), reason: "unknown" }] };
    const source = this.source();
    const drill = source?.drill;
    if (!source || !drill?.openable(id)) return { applied: [], skipped: [{ id, reason: "no-inside" }] };
    if (reachableOpen(source, this.where().local, id) === undefined) return { applied: [], skipped: [{ id, reason: "hidden" }] };
    this.pointing = null;
    this.pointOpened = null;
    this.pointPlace = null;
    this.selection = [id];
    this.setOpen(id, { kind: "region", region: { kind: "open", id } });
    return { applied: [id], skipped: [] };
  }

  clearPoint(): void {
    if (!this.pointing && !this.pointOpened) return;
    this.pointing = null;
    const opened = this.pointOpened;
    this.pointOpened = null;
    let duration = VIEW_MS;
    if (opened) {
      const from = this.effectiveOpen();
      this.open = opened.before;
      if (from !== this.effectiveOpen()) duration = this.beginOpening(from, this.effectiveOpen());
      this.prune();
      this.sync();
    }
    this.moveCamera({ kind: "step" }, duration);
  }

  fit(ids: readonly unknown[] | undefined): Resolved {
    if (ids === undefined) {
      if (this.move) this.moveCamera({ kind: "step" });
      return { applied: [], skipped: [] };
    }
    const result = this.resolve(ids, this.drawnIds());
    if (result.applied.length > 0) this.moveCamera({ kind: "region", region: { kind: "ids", ids: result.applied } });
    return result;
  }

  private noteOf(id: string): { title: string; text: string } | null {
    const scope = this.scope();
    if (!scope) return null;
    const at = atFor(scope, id);
    const facts = scope.source.facts(id, at);
    return facts?.note !== undefined ? { title: at.label(id), text: facts.note } : null;
  }

  draw(view: SceneView, at: ViewAt, camera: CameraView, viewport: Viewport, settled: boolean): void {
    this.last = { view, at, camera, viewport, shapes: null };
    if (this.signsView !== view) {
      this.signs?.root.remove();
      this.signs = new SignLayer(this.doc, this.signParent, `${this.idPrefix}s-sign`);
      this.signsView = view;
    }
    const project = (p: Spot) => toScreen(camera, viewport, p.x, p.y);
    const wanted = new Set<string>([...this.selection, ...(this.pointing?.ids ?? [])]);
    if (this.hover) wanted.add(this.hover.id);
    const focus = this.focusShown ? this.focus : null;
    if (focus !== null) wanted.add(focus);
    const byId = new Map<string, Shape[]>();
    if (wanted.size > 0) for (const shape of this.shapes()) if (wanted.has(shape.id)) byId.set(shape.id, [...(byId.get(shape.id) ?? []), shape]);
    const objects = (at.frame as { objects?: ReadonlyMap<string, { visible: number }> } | null)?.objects;
    const entries: SignEntry[] = [...byId].map(([id, shapes]) => ({
      shapes,
      selected: this.selection.includes(id),
      hovered: this.hover?.id === id,
      focused: focus === id,
      pointed: this.pointing?.ids.includes(id) === true,
      opacity: objects?.get(id)?.visible ?? 1,
    }));
    this.signs?.draw(entries, project, entries.length > 0 ? (view.covers?.() ?? []) : []);
    this.signs?.drawBack(this.backCentre(), this.backHot);
    this.marquee.draw(this.marqueeRect);
    const bounds = { x: 8, y: 8, width: viewport.width - 16, height: viewport.height - 16 };
    const boxOf = (id: string): Rect | null => {
      const shapes = byId.get(id);
      if (!shapes || shapes.length === 0) return null;
      const boxes = shapes.map((shape) => shapeBox(shape, project));
      const x0 = Math.min(...boxes.map((b) => b.x));
      const y0 = Math.min(...boxes.map((b) => b.y));
      return { x: x0, y: y0, width: Math.max(...boxes.map((b) => b.x + b.width)) - x0, height: Math.max(...boxes.map((b) => b.y + b.height)) - y0 };
    };
    const hover = this.hover;
    const note = hover && this.now() - hover.since >= HOVER_MS ? this.noteOf(hover.id) : null;
    const hoverBox = hover && note ? boxOf(hover.id) : null;
    if (!hover || !note || !hoverBox) {
      this.notePlace = null;
      this.noteTip.draw(null, null, null);
    } else {
      const size = this.noteTip.measureText(note.title, note.text);
      const noteKey = [hover.id, note.title, note.text, viewport.width, viewport.height, at.step, Math.round(camera.cx), Math.round(camera.cy), Math.round(camera.zoom * 200)].join("|");
      if (!this.notePlace || (this.notePlace.key !== noteKey && settled)) this.notePlace = { key: noteKey, place: this.hooks.placeNote(`${note.title}\n${note.text}`, hoverBox, view, at.step, camera, viewport, size) };
      const place = this.notePlace.place;
      const cx = hoverBox.x + hoverBox.width / 2;
      const cy = hoverBox.y + hoverBox.height / 2;
      const x = Math.max(bounds.x, Math.min(bounds.x + bounds.width - size.width, cx + place.dx));
      const y = Math.max(bounds.y, Math.min(bounds.y + bounds.height - size.height, cy + place.dy));
      this.noteTip.draw(note.title, note.text, { x, y });
    }
    const first = this.pointing?.ids[0];
    const pointText = this.pointing?.text ?? null;
    const pointBox = first !== undefined && pointText !== null ? boxOf(first) : null;
    if (!pointBox || pointText === null || first === undefined) {
      this.pointPlace = null;
      this.pointTip.draw(null, null, null);
      return;
    }
    const key = [first, pointText, viewport.width, viewport.height, at.step, Math.round(camera.cx), Math.round(camera.cy), Math.round(camera.zoom * 200)].join("|");
    if (!this.pointPlace || (this.pointPlace.key !== key && settled)) this.pointPlace = { key, place: this.hooks.placeNote(pointText, pointBox, view, at.step, camera, viewport) };
    const place = this.pointPlace.place;
    const cx = pointBox.x + pointBox.width / 2;
    const cy = pointBox.y + pointBox.height / 2;
    const x = cx + place.dx;
    const y = cy + place.dy;
    const bx = Math.max(x, Math.min(cx, x + place.width));
    const by = Math.max(y, Math.min(cy, y + place.height));
    const ax = Math.max(pointBox.x, Math.min(bx, pointBox.x + pointBox.width));
    const ay = Math.max(pointBox.y, Math.min(by, pointBox.y + pointBox.height));
    this.pointTip.draw(null, pointText, { x, y }, [bx, by, ax, ay]);
  }

  destroy(): void {
    this.signs?.root.remove();
    this.signs = null;
    this.onSelect = null;
  }
}
