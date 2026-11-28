import type { StepState } from "../../core/fold.js";
import type { TemplateHooks } from "../../core/machine.js";
import { TIMING, type ActionSeed } from "../../core/timeline.js";
import { quote } from "../../core/words.js";
import type { Tone } from "./schema.js";
import type { FlowModel } from "./model.js";
import type { FlowStep } from "./types.js";

export interface Hop {
  from: string;
  to: string;
  edge: string | null;
  forward: boolean;
}

export interface PacketState {
  index: number;
  path: string[];
  hops: Hop[];
  label: string | null;
  tone: Tone;
  withPrevious: boolean;
}

export interface FlowLasting {
  open: string | null;
  openPath: string[];
  openNodes: Set<string>;
}

export interface FlowMoment {
  packets: PacketState[];
}

export type FlowState = StepState<FlowLasting, FlowMoment>;

export function innermostOpen(lasting: FlowLasting): string | null {
  return lasting.openPath[lasting.openPath.length - 1] ?? null;
}

export function isStub(model: FlowModel, id: string, lasting: FlowLasting): boolean {
  const inner = innermostOpen(lasting);
  if (inner === null) return false;
  const object = model.get(id);
  return object?.type === "edge" && object.level === (model.get(inner)?.level ?? null) && object.ends !== null && (object.ends[0] === inner || object.ends[1] === inner);
}

export function drawnWhileOpen(model: FlowModel, id: string, lasting: FlowLasting): boolean {
  const inner = innermostOpen(lasting);
  if (inner === null || id === inner) return true;
  if (model.get(id)?.level === inner) return true;
  return isStub(model, id, lasting);
}

export function openChain(model: FlowModel, open: string | null): string[] {
  if (open === null || !model.get(open)) return [];
  return [...model.ancestors(open), open];
}

export function resolveHops(model: FlowModel, path: readonly string[], visible: ReadonlySet<string>): Hop[] {
  const hops: Hop[] = [];
  for (let i = 0; i + 1 < path.length; i++) {
    const from = path[i] ?? "";
    const to = path[i + 1] ?? "";
    const candidates = model.edgesJoining(from, to).filter((id) => visible.has(id));
    const forward = candidates.find((id) => model.get(id)?.ends?.[0] === from);
    const chosen = forward ?? candidates[0] ?? null;
    hops.push({ from, to, edge: chosen, forward: chosen === null ? true : model.get(chosen)?.ends?.[0] === from });
  }
  return hops;
}

function lastingFor(model: FlowModel, open: string | null): FlowLasting {
  const openPath = openChain(model, open);
  return { open, openPath, openNodes: new Set(openPath) };
}

export function flowHooks(model: FlowModel): TemplateHooks<FlowStep, FlowLasting, FlowMoment> {
  return {
    initial: () => lastingFor(model, null),
    lasting: (previous, step) => (step.open === undefined ? previous : lastingFor(model, step.open)),
    moment: (step, context) => ({
      packets: (step?.send ?? []).map((packet, index) => ({
        index,
        path: [...packet.path],
        hops: resolveHops(model, packet.path, context.visible),
        label: packet.label ?? null,
        tone: packet.tone,
        withPrevious: packet.with === "previous" && index > 0,
      })),
    }),
    gate: (id, lasting) => {
      const level = model.get(id)?.level ?? null;
      return level === null || lasting.openNodes.has(level);
    },
    region: (camera, lasting) => {
      const innermost = lasting.openPath[lasting.openPath.length - 1];
      return camera === "all" && innermost !== undefined ? { kind: "open", id: innermost } : null;
    },
    resetsCamera: (previous, next) => previous.open !== next.open,
    gateReason: (id, state) => {
      const level = model.get(id)?.level ?? null;
      if (level !== null && state.visible.has(level) && !state.lasting.openNodes.has(level)) return `it is inside ${quote(level)}, which is not open`;
      return undefined;
    },
    gateHint: (id) => {
      const ancestors = model.ancestors(id);
      const owner = ancestors[ancestors.length - 1];
      return owner === undefined ? undefined : `open ${quote(owner)} with "open"`;
    },
    drawn: (id, lasting) => drawnWhileOpen(model, id, lasting),
    drawnReason: (_id, state) => {
      const inner = state.lasting.openPath[state.lasting.openPath.length - 1];
      return inner === undefined ? undefined : `while ${quote(inner)} is open, only its inside and its own edges are drawn`;
    },
    seeds: (context): ActionSeed[] => {
      const { prev, cur } = context;
      const seeds: ActionSeed[] = [];
      if (prev.lasting.open !== cur.lasting.open) {
        const closing = prev.lasting.openPath.filter((id) => !cur.lasting.openNodes.has(id)).reverse();
        const opening = cur.lasting.openPath.filter((id) => !prev.lasting.openNodes.has(id));
        seeds.push({ id: "open", kind: "open", targets: [...closing, ...opening], stepOrder: 0, sceneOrder: 0, timing: { at: "lead" } });
      }
      for (const packet of cur.moment.packets) {
        seeds.push({
          id: `packet:${String(packet.index)}`,
          kind: "packet",
          targets: [...new Set(packet.path)],
          stepOrder: packet.index,
          sceneOrder: 0,
          timing: { at: "packet", duration: TIMING.packetPerEdge * Math.max(1, packet.path.length - 1), withPrevious: packet.withPrevious, arrives: packet.path[packet.path.length - 1] ?? null },
        });
      }
      return seeds;
    },
  };
}
