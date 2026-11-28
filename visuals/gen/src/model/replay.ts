import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { readJson } from "../util.js";
import { recordFileName, type Model, type ModelAnswer, type ModelRecord, type ModelRequest } from "./types.js";

export class ReplayMissingError extends Error {
  readonly key: string;

  constructor(key: string, searched: string[]) {
    super(`No recorded answer for "${key}". Looked in: ${searched.join(", ")}`);
    this.key = key;
  }
}

export class ReplayModel implements Model {
  readonly name: string;
  private readonly dirs: string[];
  readonly asked: string[] = [];
  readonly recordedForm?: "scene" | "visual";

  constructor(dirs: string | string[]) {
    this.dirs = Array.isArray(dirs) ? dirs : [dirs];
    this.name = `replay:${this.dirs.join(",")}`;
    for (const dir of this.dirs) {
      const manifest = join(dir, "run.json");
      if (!existsSync(manifest)) continue;
      const form = (JSON.parse(readFileSync(manifest, "utf8")) as { form?: unknown }).form;
      if (form === "scene" || form === "visual") this.recordedForm = form;
      break;
    }
  }

  async ask(request: ModelRequest): Promise<ModelAnswer> {
    this.asked.push(request.key);
    const file = recordFileName(request.key);
    const candidates = this.dirs.flatMap((dir) => [join(dir, "model", file), join(dir, file)]);
    const found = candidates.find((candidate) => existsSync(candidate));
    if (!found) throw new ReplayMissingError(request.key, candidates);
    const record = await readJson<Partial<ModelRecord>>(found);
    if (record.error) throw new Error(`Recorded as failed: ${record.error}`);
    if (!record.answer || !("data" in record.answer)) throw new Error(`Recorded answer ${found} has no answer.data`);
    if (record.answer.data === null) throw new Error(`Recorded answer ${found} is empty: the call failed when it was recorded`);
    return { ...record.answer, durationMs: 0 };
  }
}
