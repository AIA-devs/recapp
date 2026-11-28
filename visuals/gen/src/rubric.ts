import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { packageRoot } from "./util.js";

export type Judge = "model" | "reviewer" | "simulator";

export interface RubricPoint {
  id: string;
  area: string;
  title: string;
  judgedBy: Judge[];
  check: string;
  fail: string;
}

export function parseRubric(text: string): RubricPoint[] {
  const points: RubricPoint[] = [];
  let area = "";
  let current: RubricPoint | null = null;
  let field: "check" | "fail" | null = null;
  const push = () => {
    if (current) points.push({ ...current, check: current.check.trim(), fail: current.fail.trim() });
  };
  for (const line of text.split("\n")) {
    const areaMatch = /^## (.+)$/.exec(line);
    if (areaMatch) {
      push();
      current = null;
      field = null;
      area = (areaMatch[1] ?? "").trim();
      continue;
    }
    const pointMatch = /^### ([A-Z]\d+)\.\s+(.+)$/.exec(line);
    if (pointMatch) {
      push();
      current = { id: pointMatch[1] as string, area, title: (pointMatch[2] ?? "").trim(), judgedBy: [], check: "", fail: "" };
      field = null;
      continue;
    }
    if (!current) continue;
    const judged = /^Judged by:\s*(.+)$/.exec(line);
    if (judged) {
      current.judgedBy = (judged[1] ?? "")
        .split(",")
        .map((item) => item.trim().toLowerCase())
        .filter((item): item is Judge => item === "model" || item === "reviewer" || item === "simulator");
      continue;
    }
    const check = /^Check:\s*(.*)$/.exec(line);
    if (check) {
      field = "check";
      current.check = check[1] ?? "";
      continue;
    }
    const fail = /^Fail:\s*(.*)$/.exec(line);
    if (fail) {
      field = "fail";
      current.fail = fail[1] ?? "";
      continue;
    }
    if (field && line.trim() !== "") current[field] += ` ${line.trim()}`;
  }
  push();
  return points;
}

export async function loadRubric(root = packageRoot()): Promise<RubricPoint[]> {
  const points = parseRubric(await readFile(join(root, "RUBRIC.md"), "utf8"));
  if (points.length === 0) throw new Error("RUBRIC.md has no points");
  return points;
}

export function rubricForModel(points: RubricPoint[]): string {
  return points
    .filter((point) => point.judgedBy.includes("model"))
    .map((point) => `${point.id}. ${point.title}\n   Check: ${point.check}\n   Fail: ${point.fail}`)
    .join("\n");
}
