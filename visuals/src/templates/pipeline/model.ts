import { ObjectIndex, type ObjectType, type SceneObject } from "../../core/objects.js";
import { STATUSES } from "../../core/schema.js";
import type { PipelineScene } from "./types.js";

export const PIPELINE_TYPES: readonly ObjectType[] = [
  { name: "stage", line: false, hideable: false, label: "required", patch: { status: STATUSES, badge: true, label: true, sublabel: true } },
  { name: "lane", line: false, hideable: false, label: "required", patch: { status: null, badge: true, label: true, sublabel: false } },
];

export const START = "start";
export const END = "end";

export interface PipelineObject extends SceneObject {
  type: "stage" | "lane";
  position: number;
  lane: string | null;
}

export class PipelineModel {
  readonly index = new ObjectIndex<PipelineObject>(PIPELINE_TYPES);
  readonly stages: string[] = [];
  readonly lanes: string[] = [];
  readonly hasLanes: boolean;
  private readonly positions = new Map<string, number>();

  constructor(readonly scene: PipelineScene) {
    this.hasLanes = scene.lanes !== undefined && scene.lanes.length > 0;
    let order = 0;
    const laneIds = new Set((scene.lanes ?? []).map((lane) => lane.id));
    (scene.lanes ?? []).forEach((lane, i) => {
      const fresh = !this.index.get(lane.id);
      this.index.add({ id: lane.id, type: "lane", order: order++, path: ["lanes", i], containers: [], ends: null, label: lane.label, sublabel: null, hidden: false, change: lane.change ?? null, position: this.lanes.length, lane: null });
      if (fresh) this.lanes.push(lane.id);
    });
    scene.stages.forEach((stage, i) => {
      const fresh = !this.index.get(stage.id);
      const lane = stage.lane !== undefined && laneIds.has(stage.lane) ? stage.lane : null;
      this.index.add({ id: stage.id, type: "stage", order: order++, path: ["stages", i], containers: lane === null ? [] : [lane], ends: null, label: stage.label, sublabel: stage.sublabel ?? null, hidden: false, change: stage.change ?? null, position: this.stages.length, lane });
      if (fresh) {
        this.positions.set(stage.id, this.stages.length);
        this.stages.push(stage.id);
      }
    });
    this.index.seal();
  }

  get count(): number {
    return this.stages.length;
  }

  get(id: string): PipelineObject | undefined {
    return this.index.get(id);
  }

  isStage(id: string): boolean {
    return this.positions.has(id);
  }

  isPlace(at: string): boolean {
    return at === START || at === END || this.positions.has(at);
  }

  position(at: string): number {
    if (at === START) return -1;
    if (at === END) return this.stages.length;
    return this.positions.get(at) ?? -1;
  }

  laneOf(stage: string): string | null {
    return this.index.get(stage)?.lane ?? null;
  }

  stagesOf(lane: string): string[] {
    return this.stages.filter((id) => this.laneOf(id) === lane);
  }

  variants(id: string, key: "label" | "sublabel" | "badge"): string[] {
    const object = this.index.get(id);
    const out = new Set<string>();
    const base = key === "badge" ? null : object?.[key];
    if (typeof base === "string") out.add(base);
    for (const step of this.scene.steps) {
      const value = step.set?.[id]?.[key];
      if (typeof value === "string") out.add(value);
    }
    return [...out];
  }

  marked(id: string): boolean {
    return this.index.get(id)?.change !== null || this.scene.steps.some((step) => step.mark?.[id] !== undefined && step.mark[id] !== "none");
  }

  cursorPositions(): number[] {
    const out: number[] = [-1];
    let at = START;
    for (const step of this.scene.steps) {
      if (step.at !== undefined && this.isPlace(step.at)) at = step.at;
      out.push(this.position(at));
    }
    return out;
  }
}
