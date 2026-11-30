import { ObjectIndex, type ObjectType, type SceneObject } from "../../core/objects.js";
import { STATUSES } from "../../core/schema.js";
import { isLevel, isResult, type Level, type Result } from "./limits.js";
import type { ChecklistAsk, ChecklistRisk, ChecklistScene, ChecklistWork } from "./types.js";

export type Section = "ask" | "work" | "risk";
export type ItemKind = Section | "link";

export const SECTIONS: readonly Section[] = ["ask", "work", "risk"];

export const TYPE_NAMES: Readonly<Record<ItemKind, string>> = { ask: "ask", work: "work item", risk: "risk", link: "link" };

export const CHECKLIST_TYPES: readonly ObjectType[] = [
  { name: TYPE_NAMES.ask, line: false, hideable: true, noun: "ask", patch: { status: null, badge: true, label: true, sublabel: false } },
  { name: TYPE_NAMES.work, line: false, hideable: true, noun: "work item", patch: { status: STATUSES, badge: true, label: true, sublabel: false } },
  { name: TYPE_NAMES.risk, line: false, hideable: true, noun: "risk", patch: { status: null, badge: true, label: true, sublabel: false } },
  { name: TYPE_NAMES.link, line: true, hideable: false, noun: "link", patch: { status: null, badge: false, label: false, sublabel: false } },
];

export interface ChecklistObject extends SceneObject {
  kind: ItemKind;
  position: number;
}

export interface Link {
  id: string;
  ask: string;
  work: string;
}

export function linkId(ask: string, work: string): string {
  return `${ask}->${work}`;
}

export class ChecklistModel {
  readonly index = new ObjectIndex<ChecklistObject>(CHECKLIST_TYPES);
  readonly asks: string[] = [];
  readonly work: string[] = [];
  readonly risks: string[] = [];
  readonly links: Link[] = [];
  private readonly askDefs = new Map<string, ChecklistAsk>();
  private readonly workDefs = new Map<string, ChecklistWork>();
  private readonly riskDefs = new Map<string, ChecklistRisk>();
  private readonly linkById = new Map<string, Link>();

  constructor(readonly scene: ChecklistScene) {
    let order = 0;
    const add = (kind: Section, id: string, path: (string | number)[], label: string, hidden: boolean, change: SceneObject["change"], list: string[]): boolean => {
      const fresh = !this.index.get(id);
      this.index.add({ id, type: TYPE_NAMES[kind], kind, order: order++, path, containers: [], ends: null, label, sublabel: null, hidden, change, position: list.length });
      if (fresh) list.push(id);
      return fresh;
    };
    scene.asks.forEach((ask, i) => {
      if (add("ask", ask.id, ["asks", i], ask.label, ask.hidden === true, null, this.asks)) this.askDefs.set(ask.id, ask);
    });
    scene.work.forEach((work, i) => {
      if (add("work", work.id, ["work", i], work.label, work.hidden === true, work.change ?? null, this.work)) this.workDefs.set(work.id, work);
    });
    scene.risks.forEach((risk, i) => {
      if (add("risk", risk.id, ["risks", i], risk.label, risk.hidden === true, risk.change ?? null, this.risks)) this.riskDefs.set(risk.id, risk);
    });
    for (const work of this.work) {
      const def = this.workDefs.get(work);
      const seen = new Set<string>();
      def?.answers.forEach((ask, k) => {
        if (seen.has(ask) || !this.askDefs.has(ask)) return;
        seen.add(ask);
        const link: Link = { id: linkId(ask, work), ask, work };
        const index = scene.work.indexOf(def);
        this.index.add({ id: link.id, type: TYPE_NAMES.link, kind: "link", order: order++, path: ["work", index, "answers", k], containers: [], ends: [ask, work], label: null, sublabel: null, hidden: false, change: null, position: this.links.length });
        this.links.push(link);
        this.linkById.set(link.id, link);
      });
    }
    this.index.seal();
  }

  get(id: string): ChecklistObject | undefined {
    return this.index.get(id);
  }

  kindOf(id: string): ItemKind | undefined {
    return this.index.get(id)?.kind;
  }

  isAsk(id: string): boolean {
    return this.askDefs.has(id);
  }

  ask(id: string): ChecklistAsk | undefined {
    return this.askDefs.get(id);
  }

  workItem(id: string): ChecklistWork | undefined {
    return this.workDefs.get(id);
  }

  risk(id: string): ChecklistRisk | undefined {
    return this.riskDefs.get(id);
  }

  link(id: string): Link | undefined {
    return this.linkById.get(id);
  }

  ids(section: Section): readonly string[] {
    return section === "ask" ? this.asks : section === "work" ? this.work : this.risks;
  }

  definition(id: string): ChecklistAsk | ChecklistWork | ChecklistRisk | undefined {
    return this.askDefs.get(id) ?? this.workDefs.get(id) ?? this.riskDefs.get(id);
  }

  details(id: string): string[] {
    return [...(this.definition(id)?.details ?? [])];
  }

  initialResult(ask: string): Result | null {
    const result = this.askDefs.get(ask)?.result;
    return isResult(result) ? result : null;
  }

  outcome(ask: string): string | null {
    return this.askDefs.get(ask)?.outcome ?? null;
  }

  level(risk: string): Level | null {
    const level = this.riskDefs.get(risk)?.level;
    return isLevel(level) ? level : null;
  }

  linksOfAsk(ask: string): Link[] {
    return this.links.filter((link) => link.ask === ask);
  }

  linksOfWork(work: string): Link[] {
    return this.links.filter((link) => link.work === work);
  }

  unasked(work: string): boolean {
    return (this.workDefs.get(work)?.answers.length ?? 0) === 0;
  }

  risksAbout(id: string): string[] {
    return this.risks.filter((risk) => this.riskDefs.get(risk)?.about.includes(id) === true);
  }

  about(risk: string): string[] {
    return [...new Set(this.riskDefs.get(risk)?.about ?? [])].filter((id) => this.askDefs.has(id) || this.workDefs.has(id));
  }

  labels(id: string): string[] {
    const out = new Set<string>();
    const base = this.index.get(id)?.label;
    if (typeof base === "string") out.add(base);
    for (const step of this.scene.steps) {
      const value = step.set?.[id]?.label;
      if (typeof value === "string") out.add(value);
    }
    return [...out];
  }

  badges(id: string): string[] {
    const out = new Set<string>();
    for (const step of this.scene.steps) {
      const value = step.set?.[id]?.badge;
      if (typeof value === "string") out.add(value);
    }
    return [...out];
  }

  marked(id: string): boolean {
    return this.index.get(id)?.change !== null || this.scene.steps.some((step) => step.mark?.[id] !== undefined && step.mark[id] !== "none");
  }

  anyOutcome(): boolean {
    return this.asks.some((ask) => this.outcome(ask) !== null);
  }

  calloutTargets(): Map<Section, string[]> {
    const out = new Map<Section, string[]>(SECTIONS.map((section) => [section, []]));
    for (const step of this.scene.steps) {
      for (const callout of step.callout ?? []) {
        const kind = this.kindOf(callout.at);
        if (kind === undefined || kind === "link") continue;
        out.get(kind)?.push(callout.text);
      }
    }
    return out;
  }
}
