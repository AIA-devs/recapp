import { isRecord } from "./visual";

export interface ChangedFile {
  path: string;
  status: string;
  additions: number;
  deletions: number;
}

export interface Plan {
  id: string;
  template: string;
  title: string;
  question: string;
  purpose: string;
  mustShow: string[];
  objects: string[];
  beats: string[];
}

export interface GeneratedCase {
  id: string;
  run: string;
  asked: string;
  done: string;
  repository: string;
  change: string;
  files: ChangedFile[];
  commits: string[];
  plans: Plan[];
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function texts(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function count(value: unknown): number {
  return typeof value === "number" ? value : 0;
}

export function planOf(raw: unknown): Plan | null {
  if (!isRecord(raw) || typeof raw["id"] !== "string") return null;
  return {
    id: raw["id"],
    template: text(raw["template"]),
    title: text(raw["title"]),
    question: text(raw["question"]),
    purpose: text(raw["purpose"]),
    mustShow: texts(raw["mustShow"]),
    objects: texts(raw["objects"]),
    beats: texts(raw["beats"]),
  };
}

export function caseOf(raw: unknown, outline: unknown): GeneratedCase | null {
  if (!isRecord(raw) || typeof raw["id"] !== "string") return null;
  const files = Array.isArray(raw["files"]) ? raw["files"] : [];
  const visuals = isRecord(outline) && Array.isArray(outline["visuals"]) ? outline["visuals"] : [];
  return {
    id: raw["id"],
    run: text(raw["run"]),
    asked: text(raw["asked"]),
    done: text(raw["done"]),
    repository: text(raw["repository"]),
    change: text(raw["change"]),
    files: files.filter(isRecord).map((file) => ({ path: text(file["path"]), status: text(file["status"]), additions: count(file["additions"]), deletions: count(file["deletions"]) })),
    commits: texts(raw["commits"]),
    plans: visuals.map(planOf).filter((plan): plan is Plan => plan !== null),
  };
}

const caseFiles = import.meta.glob("../../data/generated/*/case.json", { eager: true, import: "default" });
const outlineFiles = import.meta.glob("../../data/generated/*/outline.json", { eager: true, import: "default" });

function folderOf(path: string): string {
  return /generated\/([^/]+)\//.exec(path)?.[1] ?? "";
}

const outlines = new Map(Object.entries(outlineFiles).map(([path, value]) => [folderOf(path), value]));

export const CASES: GeneratedCase[] = Object.entries(caseFiles)
  .map(([path, value]) => caseOf(value, outlines.get(folderOf(path))))
  .filter((entry): entry is GeneratedCase => entry !== null)
  .sort((a, b) => a.id.localeCompare(b.id));

export function caseById(id: string | null): GeneratedCase | null {
  return CASES.find((entry) => entry.id === id) ?? null;
}
