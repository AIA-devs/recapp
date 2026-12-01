import type { z } from "zod";
import type { IssueSink } from "./issues.js";
import type { CameraRegion, CommonFrame, Motion } from "./frame.js";
import type { SelectionSource } from "./selection.js";
import type { ActionSeed, StepTimeline } from "./timeline.js";

export interface StepBase {
  say?: string;
  part?: string;
  title?: string;
}

export interface SceneBase {
  version: 1;
  id?: string;
  template: string;
  title: string;
  summary?: string;
  illustrative?: boolean;
  steps: StepBase[];
}

export interface CheckContext {
  sink: IssueSink;
  inDeck: boolean;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TemplateFrame {
  common: CommonFrame;
  loops?: boolean;
}

export interface Measure {
  width(text: string, font: FontSpec): number;
  many?(items: readonly (readonly [string, FontSpec])[]): number[];
}

export interface FontSpec {
  size: number;
  weight: number;
  family: "sans" | "mono";
}

export interface ViewEnv {
  document: Document;
  measure: Measure;
  idPrefix: string;
  aspect: number;
}

export interface Obstacles {
  rects: Rect[];
  lines: { x: number; y: number }[][];
}

export interface Framing {
  rect: Rect;
  scale: number;
}

export interface ViewAt<F extends TemplateFrame = TemplateFrame> {
  step: number;
  frame: F | null;
}

export interface CameraState {
  zoom: number;
  fromZoom: number;
  toZoom: number;
  p: number;
}

export interface Spot {
  x: number;
  y: number;
}

export interface Outline {
  d: string;
  x: number;
  y: number;
  box: Rect;
}

export interface Cover {
  rect: Rect;
  radius: number;
}

export type Shape =
  | { id: string; form: "body"; rect: Rect; radius: number; outline?: Outline }
  | { id: string; form: "line"; points: readonly Spot[]; areas: readonly Rect[] }
  | { id: string; form: "inset"; rect: Rect; halo?: boolean };

export type CalloutSide = "left" | "right";

export interface CalloutPin {
  x: number;
  y: number;
  width: number;
  stack: string;
  rows: number;
  within?: { top: number; bottom: number };
}

export interface SceneView<F extends TemplateFrame = TemplateFrame> {
  readonly element: SVGGElement;
  readonly world: SVGGElement;
  readonly content: SVGGElement;
  bounds(region: CameraRegion, at: ViewAt<F>): Framing;
  anchor(id: string, at: ViewAt<F>): Rect | undefined;
  obstacles(step: number, at?: ViewAt<F>): Obstacles;
  fits(aspect: number): boolean;
  draw(frame: F, camera: CameraState): void;
  shapes?(at: ViewAt<F>): Shape[];
  back?(at: ViewAt<F>): Spot | null;
  covers?(): readonly Cover[];
  calloutSide?(id: string): CalloutSide | null;
  calloutRoom?(id: string): number;
  calloutPin?(id: string, at: ViewAt<F>): CalloutPin | null;
  calloutClip?(id: string, at: ViewAt<F>): number | null;
  destroy(): void;
}

export interface SceneEngine<F extends TemplateFrame = TemplateFrame> {
  readonly scene: SceneBase;
  readonly stepCount: number;
  readonly kinds: ReadonlyMap<string, number>;
  seeds(step: number): ActionSeed[];
  frame(step: number, t: number, timeline: StepTimeline, motion: Motion): F;
  leaving(step: number, t: number, motion: Motion): F;
  createView(env: ViewEnv): SceneView<F>;
  readonly selection?: SelectionSource<F>;
}

export interface TemplateDefinition {
  readonly name: string;
  readonly summary: string;
  readonly example: string;
  readonly schema: z.ZodType;
  readonly css: string;
  validate(input: unknown, ctx: CheckContext): SceneBase | undefined;
  engine(scene: SceneBase): SceneEngine;
}

export interface SizeEstimate {
  width: number;
  height: number;
  narrower: string;
  lower: string;
}

export interface TemplateSpec<Parsed, Scene extends SceneBase, F extends TemplateFrame> {
  name: string;
  summary: string;
  example: string;
  schema: z.ZodType<Parsed>;
  css?: string;
  size?(scene: Scene): SizeEstimate | null;
  check(parsed: Parsed, scene: Scene, ctx: CheckContext): void;
  normalise(parsed: Parsed): Scene;
  engine(scene: Scene): SceneEngine<F>;
}
