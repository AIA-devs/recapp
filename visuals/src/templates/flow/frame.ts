import { motionCurve } from "../../core/curve.js";
import { clamp01, type Motion } from "../../core/frame.js";
import type { StepMachine } from "../../core/machine.js";
import { loopPhase, type ObjectFrame } from "../../core/object-frames.js";
import type { TemplateFrame } from "../../core/template.js";
import { actionProgress, packetClock, TIMING, type StepTimeline } from "../../core/timeline.js";
import type { FlowModel, FlowObject } from "./model.js";
import { PASSAGE } from "./passage.js";
import type { Tone } from "./schema.js";
import { innermostOpen, isStub, type FlowLasting, type FlowMoment, type FlowState, type Hop } from "./state.js";
import type { FlowStep } from "./types.js";

export type { ObjectFrame } from "../../core/object-frames.js";

export interface PacketFrame {
  key: string;
  level: string | null;
  hops: Hop[];
  label: string | null;
  tone: Tone;
  fraction: number;
  opacity: number;
  still: boolean;
  lead: number;
  tail: number;
}

export interface EdgeForm {
  line: number;
  stubs: Map<string, number>;
}

export interface FlowFrame extends TemplateFrame {
  step: number;
  t: number;
  motion: Motion;
  objects: Map<string, ObjectFrame>;
  open: Map<string, number>;
  forms: Map<string, EdgeForm>;
  highlight: Map<string, number>;
  packets: PacketFrame[];
  landings: PacketFrame[];
  busyPhase: number;
  viewState?: FlowState;
}

export type FlowMachine = StepMachine<FlowObject, FlowStep, FlowLasting, FlowMoment>;

function stubOwner(model: FlowModel, id: string, lasting: FlowLasting): string | null {
  return isStub(model, id, lasting) ? innermostOpen(lasting) : null;
}

export function edgeForms(model: FlowModel, prev: FlowLasting, cur: FlowLasting, fadeOut: number, fadeIn: number): Map<string, EdgeForm> {
  const forms = new Map<string, EdgeForm>();
  if (innermostOpen(prev) === null && innermostOpen(cur) === null) return forms;
  for (const object of model.objects.values()) {
    if (object.type !== "edge") continue;
    const a = stubOwner(model, object.id, prev);
    const b = stubOwner(model, object.id, cur);
    if (a === null && b === null) continue;
    const form: EdgeForm = { line: 0, stubs: new Map() };
    const add = (owner: string | null, amount: number) => {
      if (owner === null) form.line += amount;
      else form.stubs.set(owner, (form.stubs.get(owner) ?? 0) + amount);
    };
    if (a === b) add(b, 1);
    else {
      add(a, fadeOut);
      add(b, fadeIn);
    }
    forms.set(object.id, form);
  }
  return forms;
}

export function computeFlowFrame(model: FlowModel, machine: FlowMachine, step: number, rawT: number, timeline: StepTimeline, motion: Motion): FlowFrame {
  const t = Math.max(0, rawT);
  const prev = machine.state(step - 1);
  const cur = machine.state(step);
  const openAction = timeline.byId.get("open");
  const openU = openAction ? actionProgress(openAction, t) : 1;
  const objects = machine.objectFrames(step, t, timeline, motion, (_id, appearing) => {
    if (motion === "reduced") return openU;
    return appearing ? clamp01(2 * openU - 1) : clamp01(2 * openU);
  });

  const open = new Map<string, number>();
  for (const object of model.objects.values()) {
    if (!object.hasInside) continue;
    const was = prev.lasting.openNodes.has(object.id);
    const is = cur.lasting.openNodes.has(object.id);
    let value = is ? 1 : 0;
    if (openAction && was !== is) {
      if (motion === "reduced") value = is ? openU : 1 - openU;
      else value = is ? motionCurve(clamp01(2 * openU)) : 1 - motionCurve(clamp01(2 * openU - 1));
    }
    open.set(object.id, value);
  }

  const fadeOut = !openAction ? 0 : motion === "reduced" ? 1 - openU : 1 - clamp01(2 * openU);
  const fadeIn = !openAction ? 1 : motion === "reduced" ? openU : clamp01(2 * openU - 1);
  const forms = edgeForms(model, prev.lasting, cur.lasting, fadeOut, fadeIn);

  const highlight = new Map<string, number>();
  const packets: PacketFrame[] = [];
  const landings: PacketFrame[] = [];
  for (const packet of cur.moment.packets) {
    const action = timeline.byId.get(`packet:${String(packet.index)}`);
    if (!action) continue;
    const level = model.get(packet.path[0] ?? "")?.level ?? null;
    const base = { key: `packet:${String(packet.index)}`, level, hops: packet.hops, label: packet.label, tone: packet.tone };
    if (motion === "reduced") {
      if (t < action.start) continue;
      const opacity = clamp01((t - action.start) / TIMING.reduced);
      packets.push({ ...base, fraction: 1, opacity, still: true, lead: 1, tail: 1 });
      for (const hop of packet.hops) if (hop.edge !== null) highlight.set(hop.edge, Math.max(highlight.get(hop.edge) ?? 0, opacity));
      continue;
    }
    const clock = packetClock(timeline, action, t);
    if (clock === null) continue;
    if (clock < action.duration) packets.push({ ...base, fraction: motionCurve(clock / action.duration), opacity: 1, still: false, lead: clamp01(clock / PASSAGE.lead), tail: 1 });
    else if (clock < action.duration + PASSAGE.tail) landings.push({ ...base, fraction: 1, opacity: 0, still: false, lead: 1, tail: 1 - (clock - action.duration) / PASSAGE.tail });
  }

  let loops = motion === "full" && (packets.length > 0 || timeline.packetSpan !== null || cur.pulse.length > 0);
  if (motion === "full" && !loops) {
    for (const [id, state] of cur.objects) {
      if (state.status === "busy" && cur.drawn.has(id)) {
        loops = true;
        break;
      }
    }
  }
  return {
    common: machine.commonFrame(step, t, timeline, motion),
    loops,
    step,
    t,
    motion,
    objects,
    open,
    forms,
    highlight,
    packets,
    landings,
    busyPhase: loopPhase(t, motion),
  };
}

export function settledFlowFrame(model: FlowModel, machine: FlowMachine, step: number, t: number, motion: Motion, momentary: boolean): FlowFrame {
  const state = machine.state(step);
  const settled = machine.settled(step, t, motion, momentary);
  const open = new Map<string, number>();
  for (const object of model.objects.values()) if (object.hasInside) open.set(object.id, state.lasting.openNodes.has(object.id) ? 1 : 0);
  return { common: settled.common, step, t: 0, motion, objects: settled.objects, open, forms: edgeForms(model, state.lasting, state.lasting, 0, 1), highlight: new Map(), packets: [], landings: [], busyPhase: 0 };
}
