import type { PathPart } from "./issues.js";
import type { Mark, Status } from "./schema.js";
import type { Definition, FocusGraph } from "./state.js";

export interface ObjectType {
  readonly name: string;
  readonly line: boolean;
  readonly hideable: boolean;
  /** Not read by the engine. Kept only because the round-1 reviewers' fixtures (test/review-logic-frame.test.ts) still pass it. */
  readonly label?: "required" | "optional" | "absent";
  readonly noun?: string;
  readonly patch: {
    readonly status: readonly Status[] | null;
    readonly badge: boolean;
    readonly label: boolean;
    readonly sublabel: boolean;
  };
}

export interface SceneObject extends Definition {
  id: string;
  type: string;
  order: number;
  path: PathPart[];
  containers: string[];
  ends: [string, string] | null;
  label: string | null;
  sublabel: string | null;
  hidden: boolean;
  change: Mark | null;
}

export class ObjectIndex<O extends SceneObject = SceneObject> implements FocusGraph {
  readonly objects = new Map<string, O>();
  readonly duplicates: { id: string; path: PathPart[]; first: PathPart[] }[] = [];
  readonly types: ReadonlyMap<string, ObjectType>;
  private readonly partsOf = new Map<string, string[]>();
  private readonly linesOf = new Map<string, string[]>();
  private sealed = false;

  constructor(types: readonly ObjectType[]) {
    this.types = new Map(types.map((type) => [type.name, type]));
  }

  add(object: O): void {
    if (this.sealed) throw new Error("The object index is sealed.");
    const existing = this.objects.get(object.id);
    if (existing) {
      this.duplicates.push({ id: object.id, path: object.path, first: existing.path });
      return;
    }
    this.objects.set(object.id, object);
  }

  seal(): this {
    this.sealed = true;
    for (const object of this.objects.values()) {
      const type = this.types.get(object.type);
      if (type && type.line !== (object.ends !== null)) throw new Error(`The object type "${type.name}" is ${type.line ? "a line, so" : "not a line, so"} "${object.id}" must ${type.line ? "have" : "not have"} ends.`);
      for (const container of object.containers) this.partsOf.set(container, [...(this.partsOf.get(container) ?? []), object.id]);
      if (object.ends) {
        for (const end of new Set(object.ends)) this.linesOf.set(end, [...(this.linesOf.get(end) ?? []), object.id]);
      }
    }
    return this;
  }

  get(id: string): O | undefined {
    return this.objects.get(id);
  }

  typeOf(id: string): ObjectType | undefined {
    const object = this.objects.get(id);
    return object ? this.types.get(object.type) : undefined;
  }

  ids(): Iterable<string> {
    return this.objects.keys();
  }

  containers(id: string): readonly string[] {
    return this.objects.get(id)?.containers ?? [];
  }

  ends(id: string): readonly [string, string] | undefined {
    return this.objects.get(id)?.ends ?? undefined;
  }

  parts(id: string): readonly string[] {
    return this.partsOf.get(id) ?? [];
  }

  linesAt(id: string): readonly string[] {
    return this.linesOf.get(id) ?? [];
  }

  order(id: string): number {
    return this.objects.get(id)?.order ?? Infinity;
  }
}
