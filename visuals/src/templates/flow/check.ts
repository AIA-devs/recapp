import { checkObjectFields, checkParallelLines, checkStepCount, countLimit, warnLength } from "../../core/check-common.js";
import { formatPath, type IssueSink, type PathPart } from "../../core/issues.js";
import { LIMITS } from "../../core/limits.js";
import { StepMachine } from "../../core/machine.js";
import type { RefChecker } from "../../core/refs.js";
import type { CheckContext } from "../../core/template.js";
import { article, didYouMean, quote, quoteList } from "../../core/words.js";
import { FlowModel } from "./model.js";
import type { FlowSceneInput } from "./schema.js";
import { flowHooks, type FlowLasting, type FlowMoment, type FlowState } from "./state.js";
import type { FlowLevel, FlowScene } from "./types.js";

function where(owner: string | null): string {
  return owner === null ? "at the top level" : `inside ${quote(owner)}`;
}

interface LevelVisit {
  level: FlowLevel;
  owner: string | null;
  depth: number;
  path: PathPart[];
}

function walkLevels(scene: FlowScene): LevelVisit[] {
  const out: LevelVisit[] = [];
  const visit = (level: FlowLevel, owner: string | null, depth: number, path: PathPart[]) => {
    out.push({ level, owner, depth, path });
    level.nodes.forEach((node, index) => {
      if (node.inside) visit(node.inside, node.id, depth + 1, [...path, "nodes", index, "inside"]);
    });
  };
  visit(scene, null, 0, []);
  return out;
}

interface InputLevel {
  edges?: { id?: string | undefined; from: string; to: string }[] | undefined;
  nodes: { inside?: InputLevel | undefined }[];
}

function checkParallelEdges(input: InputLevel, path: PathPart[], sink: IssueSink): void {
  checkParallelLines(sink, path, input.edges ?? []);
  input.nodes.forEach((node, index) => {
    if (node.inside) checkParallelEdges(node.inside, [...path, "nodes", index, "inside"], sink);
  });
}

function checkStructure(model: FlowModel, scene: FlowScene, sink: IssueSink): void {
  for (const duplicate of model.index.duplicates) {
    sink.error([...duplicate.path, "id"], `The id ${quote(duplicate.id)} is already used at ${formatPath(duplicate.first)}.`, "Ids are unique in the whole scene, inner flows included. Rename one of the two objects.");
  }
  for (const visit of walkLevels(scene)) {
    const levelNodes = visit.level.nodes.map((node) => node.id);
    const levelGroups = visit.level.groups.map((group) => group.id);
    if (visit.depth > LIMITS.insideDepth.hard) {
      sink.error(visit.path, `Inner flows nest at most ${String(LIMITS.insideDepth.hard)} levels deep; this one is at level ${String(visit.depth)}.`, "Move this inner flow up one level, or show it in its own scene.");
    } else if (visit.depth > LIMITS.insideDepth.recommended) {
      sink.warn(visit.path, `This inner flow is at level ${String(visit.depth)}; one level of "inside" reads best.`);
    }
    countLimit(sink, [...visit.path, "nodes"], visit.level.nodes.length, LIMITS.nodesPerLevel, "nodes on one level");
    countLimit(sink, [...visit.path, "edges"], visit.level.edges.length, LIMITS.edgesPerLevel, "edges on one level");
    countLimit(sink, [...visit.path, "groups"], visit.level.groups.length, LIMITS.groupsPerLevel, "groups on one level");

    visit.level.nodes.forEach((node, index) => {
      const nodePath = [...visit.path, "nodes", index];
      checkObjectFields(sink, nodePath, node);
      if (node.group !== undefined) {
        const target = model.get(node.group);
        if (!target || target.type !== "group") {
          sink.error([...nodePath, "group"], `No group with id ${quote(node.group)} ${where(visit.owner)}.`, didYouMean(node.group, levelGroups) ?? (levelGroups.length > 0 ? `Groups here: ${quoteList(levelGroups)}.` : `Add the group to "groups" ${where(visit.owner)}.`));
        } else if (target.level !== visit.owner) {
          sink.error([...nodePath, "group"], `The group ${quote(node.group)} is ${where(target.level)}, but this node is ${where(visit.owner)}.`, "A node belongs to a group on its own level.");
        }
      }
    });
    visit.level.edges.forEach((edge, index) => {
      const edgePath = [...visit.path, "edges", index];
      checkObjectFields(sink, edgePath, edge);
      for (const end of ["from", "to"] as const) {
        const id = edge[end];
        const target = model.get(id);
        if (!target) {
          sink.error([...edgePath, end], `No node with id ${quote(id)}.`, didYouMean(id, levelNodes) ?? `Nodes ${where(visit.owner)}: ${quoteList(levelNodes)}.`);
        } else if (target.type !== "node") {
          sink.error([...edgePath, end], `${quote(id)} is ${article(target.type)}, not a node.`, "Edges join nodes.");
        } else if (target.level !== visit.owner) {
          sink.error([...edgePath, end], `The node ${quote(id)} is ${where(target.level)}, but this edge is ${where(visit.owner)}.`, "Both ends of an edge are on the same level: both at the top, or both inside the same node.");
        }
      }
      if (edge.from === edge.to) {
        sink.error([...edgePath, "to"], "An edge cannot go from a node to itself.", "Remove the edge, or show the work inside the node with \"inside\".");
      }
    });
    visit.level.groups.forEach((group, index) => checkObjectFields(sink, [...visit.path, "groups", index], group));
  }
  const total = model.nodeCount();
  countLimit(sink, ["nodes"], total, LIMITS.nodesPerScene, "nodes in the scene, all levels together");
}

class FlowStepChecks {
  constructor(
    private readonly model: FlowModel,
    private readonly refs: RefChecker<FlowLasting, FlowMoment>,
  ) {}

  check(index: number): void {
    const step = this.model.scene.steps[index];
    const cur = this.refs.states[index + 1];
    if (!step || !cur) return;
    const base: PathPart[] = ["steps", index];
    this.refs.checkCommon(index, step);
    if (step.open !== undefined && step.open !== null) {
      const openable = [...this.model.objects.values()].filter((o) => o.hasInside).map((o) => o.id);
      const object = this.refs.exists([...base, "open"], step.open, "open", openable);
      if (object && !this.model.get(step.open)?.hasInside) {
        this.refs.sink.error([...base, "open"], `${quote(step.open)} has no "inside", so it cannot be opened.`, openable.length > 0 ? `Nodes that can be opened: ${quoteList(openable)}.` : "Give the node an \"inside\" flow first.");
      } else if (object && !cur.visible.has(step.open)) {
        this.refs.sink.error([...base, "open"], `${quote(step.open)} is not visible at this step, so "open" cannot name it: ${this.refs.reason(step.open, cur)}.`, this.refs.visibilityHint(step.open));
      }
    }
    const packets = step.send ?? [];
    if (packets.length > LIMITS.packetsPerStep.recommended) {
      this.refs.sink.warn([...base, "send"], `${String(packets.length)} packets in one step; up to ${String(LIMITS.packetsPerStep.recommended)} reads best.`, "Move some of them to another step.");
    }
    packets.forEach((packet, i) => this.checkPacket([...base, "send", i], packet, i, cur));
  }

  private checkPacket(path: PathPart[], packet: { path: string[]; label?: string; with?: "previous" }, index: number, state: FlowState): void {
    const sink = this.refs.sink;
    warnLength(sink, [...path, "label"], packet.label, LIMITS.packetLabel, "The packet label");
    if (index === 0 && packet.with !== undefined) {
      sink.error([...path, "with"], "\"with\": \"previous\" is not allowed on the first packet.", "Remove it: the first packet starts the first group.");
    }
    const first = this.model.get(packet.path[0] ?? "");
    const level = first?.type === "node" ? first.level : undefined;
    const levelNodes = level === undefined ? [...this.model.objects.values()].filter((o) => o.type === "node").map((o) => o.id) : (this.model.level(level)?.nodes ?? []);
    let usable = true;
    packet.path.forEach((id, i) => {
      const nodePath = [...path, "path", i];
      const object = this.model.get(id);
      if (!object) {
        sink.error(nodePath, `No node with id ${quote(id)}.`, didYouMean(id, levelNodes));
        usable = false;
        return;
      }
      if (object.type !== "node") {
        sink.error(nodePath, `${quote(id)} is ${article(object.type)}, not a node.`, "A packet path lists nodes.");
        usable = false;
        return;
      }
      if (level !== undefined && object.level !== level) {
        sink.error(nodePath, `${quote(id)} is ${where(object.level)}, but the packet starts ${where(level)}.`, "A packet travels on one level: all its nodes at the top, or all inside the same node.");
        usable = false;
        return;
      }
      if (i > 0 && packet.path[i - 1] === id) {
        sink.error(nodePath, `The path visits ${quote(id)} twice in a row.`, "Remove the repeated id.");
        usable = false;
        return;
      }
      if (!state.visible.has(id)) {
        sink.error(nodePath, `${quote(id)} is not visible at this step, so a packet cannot pass it: ${this.refs.reason(id, state)}.`, this.refs.visibilityHint(id));
        usable = false;
      }
    });
    if (!usable) return;
    for (let i = 0; i + 1 < packet.path.length; i++) {
      const a = packet.path[i] ?? "";
      const b = packet.path[i + 1] ?? "";
      const joining = this.model.edgesJoining(a, b);
      if (joining.some((id) => state.visible.has(id))) continue;
      if (joining.length > 0) {
        sink.error([...path, "path", i + 1], `The edge between ${quote(a)} and ${quote(b)} is not visible at this step.`, `Show ${quote(joining[0] ?? "")} in this step or earlier. ${this.refs.visibilityHint(joining[0] ?? "")}`);
      } else {
        sink.error([...path, "path", i + 1], `No edge joins ${quote(a)} and ${quote(b)}.`, "Add an edge between them, or route the packet through nodes that are joined.");
      }
    }
  }
}

export interface FlowChecked {
  model: FlowModel;
  states: readonly FlowState[];
}

export function checkFlow(input: FlowSceneInput, scene: FlowScene, ctx: CheckContext): FlowChecked {
  const sink = ctx.sink;
  checkParallelEdges(input, [], sink);
  const model = new FlowModel(scene);
  checkStructure(model, scene, sink);
  warnLength(sink, ["title"], scene.title, LIMITS.sceneTitle, "The title");
  warnLength(sink, ["summary"], scene.summary, LIMITS.summary, "The summary");
  checkStepCount(sink, scene.steps.length, ctx.inDeck);
  const machine = new StepMachine(model.index, scene.steps, flowHooks(model));
  const checker = new FlowStepChecks(model, machine.refs(sink));
  scene.steps.forEach((_, index) => checker.check(index));
  return { model, states: machine.states };
}
