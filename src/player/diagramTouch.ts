import { insideLine, pickedLine, type GuideTarget } from "../voice/guide.js";
import { selectionAfter, type DiagramPlace, type OpenNode, type SelectedElement, type SelectionReport, type VisualPlace, type VisualSelection } from "./visual.js";

export type TouchEffect = { type: "leave" } | { type: "say"; text: string; pointIndex: number; target: GuideTarget } | { type: "reset" };

function samePath(a: readonly OpenNode[], b: readonly OpenNode[]): boolean {
  return a.length === b.length && a.every((node, index) => node.id === b[index]?.id);
}

function within(inner: readonly OpenNode[], outer: readonly OpenNode[]): boolean {
  return inner.length <= outer.length && inner.every((node, index) => node.id === outer[index]?.id);
}

export class DiagramTouch {
  private path: OpenNode[] = [];
  private byViewer = false;
  private branched = false;
  private said: string | null = null;
  private agentActing = false;
  private agentTargets: readonly string[] = [];
  private readonly openable = new Set<string>();
  private readonly labels = new Map<string, string>();

  constructor(
    private readonly pointIndex: number,
    private readonly selection: VisualSelection,
    private readonly place: VisualPlace,
    readonly placeKnown: boolean,
  ) {}

  get away(): boolean {
    return this.branched;
  }

  onPlace(place: DiagramPlace | null): TouchEffect[] {
    if (!this.placeKnown) return [];
    const path = place?.openPath ?? [];
    const before = this.path;
    const byViewer = place?.byViewer === true;
    this.moveTo(path, byViewer);
    if (!byViewer || path.length === 0 || within(path, before)) return [];
    if (this.agentActing || this.agentTargets.includes(path[path.length - 1]?.id ?? "")) {
      this.agentTargets = [];
      this.branched = true;
      return [];
    }
    return this.entered(path);
  }

  onSelection(report: SelectionReport | null): TouchEffect[] {
    for (const item of report?.items ?? []) this.labels.set(item.id, item.label);
    const now = selectionAfter(this.selection.at(this.pointIndex), report);
    if (now) this.selection.set(this.pointIndex, now);
    else this.selection.clear(this.pointIndex);
    if (!this.placeKnown) this.moveTo(this.nodes(report?.openPath ?? []), this.branched);
    return [];
  }

  onPicked(element: SelectedElement, openPath: readonly string[]): TouchEffect[] {
    this.labels.set(element.id, element.label);
    for (const id of openPath) this.openable.add(id);
    this.selection.set(this.pointIndex, element);
    if (this.agentActing || openPath.includes(element.id) || this.openable.has(element.id)) return [];
    return this.say(`picked:${element.id}`, pickedLine(element.label), { kind: "picked", id: element.id });
  }

  onInteract(kind: string, report: SelectionReport | null): TouchEffect[] {
    if (this.placeKnown || kind !== "open") return [];
    for (const item of report?.items ?? []) this.labels.set(item.id, item.label);
    const path = this.nodes(report?.openPath ?? []);
    if (path.length === 0) return [];
    this.moveTo(path, true);
    return this.entered(path);
  }

  agentShows(targets: readonly string[], act: () => void): TouchEffect[] {
    this.agentActing = true;
    this.agentTargets = targets;
    try {
      act();
    } finally {
      this.agentActing = false;
      this.branched = true;
    }
    return [];
  }

  onStep(): void {
    this.forget();
  }

  onShowOn(back: boolean): TouchEffect[] {
    if (this.branched) {
      this.forget();
      return [{ type: "reset" }];
    }
    this.said = null;
    if (back) this.selection.clear(this.pointIndex);
    return [];
  }

  dispose(): void {
    this.forget();
  }

  private entered(path: readonly OpenNode[]): TouchEffect[] {
    this.branched = true;
    const inner = path[path.length - 1];
    const line = inner ? this.say(`inside:${path.map((node) => node.id).join("/")}`, insideLine(inner.label), { kind: "inside", openPath: path.map((node) => node.id) }) : [];
    return [{ type: "leave" }, ...line];
  }

  private say(key: string, text: string, target: GuideTarget): TouchEffect[] {
    if (key === this.said) return [];
    this.said = key;
    return [{ type: "say", text, pointIndex: this.pointIndex, target }];
  }

  private nodes(ids: readonly string[]): OpenNode[] {
    return ids.map((id) => ({ id, label: this.labels.get(id) ?? id }));
  }

  private moveTo(path: OpenNode[], byViewer: boolean): void {
    const changed = !samePath(path, this.path);
    for (const node of path) {
      this.openable.add(node.id);
      this.labels.set(node.id, node.label);
    }
    this.path = path;
    this.byViewer = path.length > 0 && byViewer;
    if (changed) this.said = null;
    if (path.length > 0) this.place.set(this.pointIndex, { openPath: path, byViewer: this.byViewer });
    else this.place.clear(this.pointIndex);
  }

  private forget(): void {
    this.agentTargets = [];
    this.path = [];
    this.byViewer = false;
    this.branched = false;
    this.said = null;
    this.selection.clear(this.pointIndex);
    this.place.clear(this.pointIndex);
  }
}
