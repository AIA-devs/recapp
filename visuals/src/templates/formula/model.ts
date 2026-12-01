import { ObjectIndex, type ObjectType, type SceneObject } from "../../core/objects.js";
import { formOf, formulaFacts, isObject, visitLine, type Form, type FormulaFacts } from "./facts.js";
import type { FormulaLine, FormulaScene, TermObject } from "./types.js";

export type FormulaKind = "line" | "term";

export const FORMULA_TYPES: readonly ObjectType[] = [
  { name: "line", line: false, hideable: true, noun: "line", patch: { status: null, badge: true, label: true, sublabel: false } },
  { name: "term", line: false, hideable: true, noun: "term", patch: { status: null, badge: false, label: false, sublabel: false } },
];

export interface FormulaObject extends SceneObject {
  kind: FormulaKind;
  form: Form | null;
  line: string;
}

export class FormulaModel {
  readonly index = new ObjectIndex<FormulaObject>(FORMULA_TYPES);
  readonly lines: string[] = [];
  readonly terms: string[] = [];
  readonly symbols: string[] = [];
  readonly facts: FormulaFacts;
  private readonly lineDefs = new Map<string, FormulaLine>();
  private readonly termDefs = new Map<string, TermObject>();
  private readonly termsOf = new Map<string, string[]>();

  constructor(readonly scene: FormulaScene) {
    this.facts = formulaFacts(scene, scene.steps);
    let order = 0;
    scene.lines.forEach((line, i) => {
      const fresh = !this.index.get(line.id);
      this.index.add({ id: line.id, type: "line", kind: "line", form: null, line: line.id, order: order++, path: ["lines", i], containers: [], ends: null, label: line.label ?? null, sublabel: null, hidden: line.hidden === true, change: line.change ?? null });
      if (fresh) {
        this.lines.push(line.id);
        this.lineDefs.set(line.id, line);
        this.termsOf.set(line.id, []);
      }
      visitLine(line, i, ({ term, path, holder }) => {
        if (!isObject(term) || term.id === undefined) return;
        const known = this.index.get(term.id);
        const form = formOf(term);
        this.index.add({ id: term.id, type: "term", kind: "term", form, line: line.id, order: order++, path, containers: [holder], ends: null, label: null, sublabel: null, hidden: term.hidden === true, change: term.change ?? null });
        if (known) return;
        this.terms.push(term.id);
        this.termDefs.set(term.id, term);
        if (form === "symbol") this.symbols.push(term.id);
        const list = this.termsOf.get(line.id);
        if (list && holder === line.id) list.push(term.id);
      });
    });
    this.index.seal();
  }

  get(id: string): FormulaObject | undefined {
    return this.index.get(id);
  }

  kindOf(id: string): FormulaKind | undefined {
    return this.index.get(id)?.kind;
  }

  line(id: string): FormulaLine | undefined {
    return this.lineDefs.get(id);
  }

  term(id: string): TermObject | undefined {
    return this.termDefs.get(id);
  }

  topTerms(line: string): readonly string[] {
    return this.termsOf.get(line) ?? [];
  }

  lineOf(id: string): string | undefined {
    return this.index.get(id)?.line;
  }

  lineNumber(id: string): number {
    return this.lines.indexOf(id) + 1;
  }

  definition(id: string): FormulaLine | TermObject | undefined {
    return this.lineDefs.get(id) ?? this.termDefs.get(id);
  }

  marked(id: string): boolean {
    return this.facts.marked.has(id);
  }
}
