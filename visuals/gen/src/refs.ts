import { existsSync, statSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { basename, extname, isAbsolute, join, normalize } from "node:path";
import type { Issue, Ref, RefCheck } from "./types.js";
import { exec, isRecord } from "./util.js";

const NEAR_LINES = 6;
const IDENTIFIER = /^[\w$]+(?:(?:\.|::|#)[\w$]+)*$/;
const KEYWORDS =
  "pub(?:\\([^)]*\\))?|export|default|async|static|public|private|protected|internal|override|readonly|abstract|final|unsafe|extern|inline|virtual|const|let|var|val|def|fn|func|function\\*?|class|struct|enum|trait|interface|type|impl(?:<[^>]*>)?|mod|module|object|record|namespace|declare|get|set";

export interface RefRepo {
  root: string;
  base?: string;
  changedFiles?: string[];
}

interface FoundRef {
  path: string;
  ref: Ref;
  removed: boolean;
  label: string;
}

type Side = "head" | "base";

interface Source {
  content: string;
  lines: string[];
  side: Side;
}

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function removedIds(scene: unknown): Set<string> {
  const ids = new Set<string>();
  const steps = isRecord(scene) && Array.isArray(scene.steps) ? scene.steps : [];
  for (const step of steps) {
    if (!isRecord(step)) continue;
    if (isRecord(step.mark)) for (const [id, mark] of Object.entries(step.mark)) if (mark === "removed") ids.add(id);
    if (!Array.isArray(step.apply)) continue;
    for (const entry of step.apply) {
      if (!isRecord(entry) || typeof entry.table !== "string") continue;
      if (typeof entry.delete === "string") ids.add(`${entry.table}#${entry.delete}`);
      if (typeof entry.removeColumn === "string") ids.add(`${entry.table}.${entry.removeColumn}`);
    }
  }
  return ids;
}

function objectId(value: Record<string, unknown>, parentKey: string | null, tableId: string | null): string | null {
  if (typeof value.id === "string") {
    if (tableId && parentKey === "rows") return `${tableId}#${value.id}`;
    if (tableId && (parentKey === "columns" || parentKey === "fields")) return `${tableId}.${value.id}`;
    return value.id;
  }
  if (typeof value.from === "string" && typeof value.to === "string") return `${value.from}->${value.to}`;
  return null;
}

function collectRefs(scene: unknown): FoundRef[] {
  const removed = removedIds(scene);
  const out: FoundRef[] = [];
  const walk = (value: unknown, path: string, parentKey: string | null, tableId: string | null, inheritedRemoved: boolean): void => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, `${path}[${index}]`, parentKey, tableId, inheritedRemoved));
      return;
    }
    if (!isRecord(value)) return;
    const id = objectId(value, parentKey, tableId);
    const isRemoved = inheritedRemoved || value.change === "removed" || (id !== null && removed.has(id));
    const ownTable = typeof value.id === "string" && ((Array.isArray(value.columns) && Array.isArray(value.rows)) || Array.isArray(value.fields)) ? value.id : tableId;
    for (const [key, item] of Object.entries(value)) {
      if (key === "steps" && path === "") continue;
      const childPath = path ? `${path}.${key}` : key;
      if (key === "ref" && Array.isArray(item)) {
        item.forEach((ref, index) => {
          if (isRecord(ref) && typeof ref.file === "string") out.push({ path: `${childPath}[${index}]`, ref: ref as unknown as Ref, removed: isRemoved, label: typeof value.label === "string" ? value.label : "" });
        });
      } else {
        walk(item, childPath, key, ownTable, isRemoved);
      }
    }
  };
  walk(scene, "", null, null, false);
  return out;
}

function indentOf(line: string): number {
  return line.length - line.trimStart().length;
}

export function blockEnd(lines: string[], start: number): number {
  const first = lines[start];
  if (first === undefined) return start;
  const indent = indentOf(first);
  let end = start;
  for (let index = start + 1; index < lines.length; index++) {
    const text = lines[index] as string;
    const trimmed = text.trim();
    if (trimmed === "") continue;
    const current = indentOf(text);
    if (current > indent) {
      end = index;
      continue;
    }
    if (current === indent && /^([\])}]|end\b)/.test(trimmed)) {
      end = index;
      if (/[:{]$/.test(trimmed)) continue;
    }
    break;
  }
  return end;
}

export function definitionLines(lines: string[], name: string): number[] {
  const n = escape(name);
  const patterns = [
    new RegExp(`^\\s*(?:(?:${KEYWORDS})\\s+)+(?:\\([^)]*\\)\\s*)?${n}(?![\\w$])`),
    new RegExp(`^\\s*${n}\\s*(?::(?!:)|=(?![=>]))`),
    new RegExp(`^\\s*(?:(?:async|static|get|set|public|private|protected|override|readonly)\\s+)*\\*?${n}\\s*(?:<[^>]*>)?\\s*\\([^)]*\\)?[^;]*[{:]\\s*$`),
    new RegExp(`^\\s*${n}\\s+[\\w*\\[\\].]+(?:\\s*\\x60[^\\x60]*\\x60)?\\s*$`),
    new RegExp(`(?:^|[^\\w$.])(?:self|this|cls)\\.${n}\\s*[:=](?!=)`),
    new RegExp(`\\.${n}\\s*=(?![=>])`),
    new RegExp(`\\bcreate\\s+(?:table|index|view|type|function|trigger|sequence)\\s+(?:if\\s+not\\s+exists\\s+)?["\\x60]?${n}(?![\\w$])`, "i"),
    new RegExp(`["'\\x60]${n}["'\\x60]`),
    new RegExp(`\\b(?:impl|for)\\s+(?:<[^>]*>\\s*)?${n}(?![\\w$])`),
  ];
  const found: number[] = [];
  lines.forEach((line, index) => {
    if (patterns.some((pattern) => pattern.test(line))) found.push(index + 1);
  });
  return found;
}

function occurrenceLines(lines: string[], needle: string): number[] {
  const word = /^[\w$]/.test(needle) && /[\w$]$/.test(needle) ? new RegExp(`(^|[^\\w$])${escape(needle)}($|[^\\w$])`) : null;
  const found: number[] = [];
  lines.forEach((line, index) => {
    if (word ? word.test(line) : line.includes(needle)) found.push(index + 1);
  });
  return found;
}

function atOrInside(lines: string[], starts: number[], line: number): boolean {
  return starts.some((start) => Math.abs(start - line) <= NEAR_LINES || (start <= line && line <= blockEnd(lines, start - 1) + 1));
}

function excerpt(lines: string[], line: number | undefined): string | undefined {
  if (line === undefined) return undefined;
  const text = lines[line - 1];
  return text === undefined ? undefined : text.trim().slice(0, 160);
}

async function readSide(repo: RefRepo, file: string, side: Side): Promise<Source | null> {
  let content: string | null = null;
  if (side === "head") {
    const full = join(repo.root, file);
    if (existsSync(full) && statSync(full).isFile()) content = await readFile(full, "utf8");
  } else if (repo.base) {
    const result = await exec("git", ["show", `${repo.base}:${file}`], { cwd: repo.root });
    if (result.code === 0) content = result.stdout;
  }
  return content === null ? null : { content, lines: content.split("\n"), side };
}

interface Verdict {
  ok: boolean;
  problem?: string;
  hint?: string;
  excerpt?: string;
  quality: number;
}

function word(name: string): RegExp {
  return new RegExp(`(^|[^\\w$])${escape(name)}($|[^\\w$])`);
}

function shownAt(lines: string[], line: number | undefined, quality: number): Verdict {
  const shown = excerpt(lines, line);
  return shown === undefined ? { ok: true, quality } : { ok: true, excerpt: shown, quality };
}

function judge(source: Source, ref: Ref, file: string): Verdict {
  const { lines } = source;
  const where = source.side === "base" ? `"${file}" at the commit before the change` : `"${file}"`;
  if (ref.line !== undefined && ref.line > lines.length) {
    return { ok: false, quality: 0, problem: `Line ${ref.line} is past the end of ${where}, which has ${lines.length} lines.`, hint: "Read the file and give the line where the thing is defined, or leave line out." };
  }
  if (ref.symbol === undefined) return shownAt(lines, ref.line, 1);
  const symbol = ref.symbol.trim().replace(/\(\s*\)$/, "");
  if (!IDENTIFIER.test(symbol)) {
    const found = occurrenceLines(lines, symbol);
    if (found.length === 0) return { ok: false, quality: 0, problem: `"${ref.symbol}" does not occur in ${where}.`, hint: "Use the text exactly as the code writes it, or point the ref at the file where it is." };
    if (ref.line !== undefined && !atOrInside(lines, found, ref.line)) {
      return { ok: false, quality: 0, problem: `"${ref.symbol}" is not near line ${ref.line} of ${where}; it occurs at line ${found.slice(0, 5).join(", ")}.`, hint: `Set line to ${found[0]}.` };
    }
    return shownAt(lines, ref.line ?? found[0], 1);
  }
  const parts = symbol.split(/\.|::|#/).filter((part) => part.length > 0);
  const name = parts[parts.length - 1] as string;
  const owner = parts.length > 1 ? (parts[0] as string) : null;
  let definitions = definitionLines(lines, name);
  let inOwner: (line: number) => boolean = () => true;
  if (owner !== null) {
    const segments = file.split("/").map((segment) => basename(segment, extname(segment)));
    if (!segments.includes(owner)) {
      if (occurrenceLines(lines, owner).length === 0) {
        return { ok: false, quality: 0, problem: `"${owner}" of "${ref.symbol}" does not occur in ${where}.`, hint: "Name the owner as the code writes it, or point the ref at the file that defines it." };
      }
      const owners = definitionLines(lines, owner);
      const ownerWord = word(owner);
      inOwner = (line) => ownerWord.test(lines[line - 1] ?? "") || owners.some((start) => start <= line && line <= blockEnd(lines, start - 1) + 1);
      const all = definitions;
      definitions = definitions.filter(inOwner);
      if (definitions.length === 0 && all.length > 0) {
        return { ok: false, quality: 0, problem: `"${name}" is defined in ${where} (line ${all.slice(0, 5).join(", ")}), but not inside "${owner}".`, hint: `Name the class or object that holds it as the owner, or point at the "${name}" inside "${owner}".` };
      }
    }
  }
  if (definitions.length === 0) {
    const uses = occurrenceLines(lines, name);
    if (uses.length === 0) return { ok: false, quality: 0, problem: `"${ref.symbol}" does not occur in ${where}.`, hint: "Use the name exactly as the code writes it, or point the ref at the file that defines it." };
    return {
      ok: false,
      quality: 0,
      problem: `"${name}" is used in ${where} (line ${uses.slice(0, 5).join(", ")}) but not defined there.`,
      hint: "Point the ref at the file that defines it, or keep this line and name the function or class that contains it as the symbol.",
    };
  }
  if (ref.line !== undefined) {
    const line = ref.line;
    const near = definitions.some((start) => Math.abs(start - line) <= NEAR_LINES) && inOwner(line);
    const inside = definitions.some((start) => start <= line && line <= blockEnd(lines, start - 1) + 1);
    if (!near && !inside) {
      return {
        ok: false,
        quality: 0,
        problem: `Line ${line} of ${where} is neither at "${ref.symbol}" nor inside its body; "${name}" is defined${owner ? ` in "${owner}"` : ""} at line ${definitions.slice(0, 5).join(", ")}.`,
        hint: `Give the line where "${ref.symbol}" is defined (such as ${definitions[0]}), or keep line ${line} and name the function or class that contains it as the symbol.`,
      };
    }
    return shownAt(lines, line, near ? 2 : 1);
  }
  return shownAt(lines, definitions[0], 2);
}

function labelHits(label: string, text: string | undefined): number {
  if (!text) return 0;
  const lower = text.toLowerCase();
  return label
    .toLowerCase()
    .split(/[^a-z0-9_]+/)
    .filter((part) => part.length >= 3)
    .filter((part) => lower.includes(part)).length;
}

export async function checkRefs(scene: unknown, repo: RefRepo): Promise<RefCheck[]> {
  const changed = new Set(repo.changedFiles ?? []);
  const cache = new Map<string, Promise<Source | null>>();
  const source = (file: string, side: Side): Promise<Source | null> => {
    const key = `${side}:${file}`;
    let found = cache.get(key);
    if (!found) {
      found = readSide(repo, file, side);
      cache.set(key, found);
    }
    return found;
  };
  const checks: RefCheck[] = [];
  for (const { path, ref, removed, label } of collectRefs(scene)) {
    const file = ref.file.replace(/^\.\//, "");
    const base: RefCheck = { path, ref, ok: true, inDiff: changed.has(file) };
    if (isAbsolute(file) || normalize(file).startsWith("..")) {
      checks.push({ ...base, side: "head", ok: false, problem: `"${ref.file}" is not a path relative to the repository root.`, hint: "Write the path from the repository root, without a leading slash." });
      continue;
    }
    const sides: Side[] = removed && repo.base ? ["base", "head"] : ["head"];
    const results: { check: RefCheck; score: number }[] = [];
    for (const side of sides) {
      const found = await source(file, side);
      if (!found) {
        const where = side === "base" ? "at the commit before the change" : "at the new version";
        results.push({ check: { ...base, side, ok: false, problem: `The file "${file}" does not exist in the repository ${where}.`, hint: "Open the repository to find the right path, or remove this ref if the thing is not in the code." }, score: -1 });
        continue;
      }
      const verdict = judge(found, ref, file);
      const check: RefCheck = { ...base, side, ok: verdict.ok };
      if (verdict.problem) check.problem = verdict.problem;
      if (verdict.hint) check.hint = verdict.hint;
      if (verdict.excerpt) check.excerpt = verdict.excerpt;
      results.push({ check, score: verdict.ok ? 100 + verdict.quality * 10 + Math.min(5, labelHits(label, verdict.excerpt)) : -1 });
    }
    const best = results.reduce((top, item) => (item.score > top.score ? item : top), results[0] as { check: RefCheck; score: number });
    if (!best.check.ok && removed && !repo.base) {
      checks.push({ ...base, ok: true, unchecked: true, hint: "Not checked: the object is removed by the change, and the commit before the change is not known. Give repo.base to check it." });
      continue;
    }
    checks.push(best.check);
  }
  return checks;
}

export function refIssues(checks: RefCheck[]): Issue[] {
  return checks
    .filter((check) => !check.ok)
    .map((check) => {
      const issue: Issue = { path: check.path, message: check.problem ?? "Broken ref." };
      if (check.hint) issue.hint = check.hint;
      return issue;
    });
}
