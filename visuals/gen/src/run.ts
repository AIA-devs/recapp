import { existsSync } from "node:fs";
import { readFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { recordFileName, type ModelRecord } from "./model/types.js";
import type { Form, GlobalStage, StageName, VisualStage } from "./types.js";
import { readJson, writeJson, writeText } from "./util.js";

export type StageStatus = "pending" | "running" | "done" | "failed";

export interface StageRecord {
  status: StageStatus;
  startedAt?: string;
  ms?: number;
  error?: string;
  calls?: number;
  files?: string[];
}

export interface CallRecord {
  key: string;
  stage: StageName;
  visual?: string;
  round?: number;
  ms: number;
  costUsd?: number;
  file: string;
  error?: string;
  superseded?: boolean;
}

export interface Manifest {
  version: 1;
  createdAt: string;
  updatedAt: string;
  model: string;
  models?: string[];
  form: Form;
  validator: string;
  catalog?: { source: string; offered: string[]; withoutGuidance: string[]; notDrawn: string[]; lines: string[] };
  stages: Partial<Record<GlobalStage, StageRecord>>;
  visuals: Record<string, Partial<Record<VisualStage, StageRecord>>>;
  calls: CallRecord[];
}

export class RunDir {
  readonly root: string;
  private manifest: Manifest | null = null;
  private writing: Promise<void> = Promise.resolve();

  constructor(root: string) {
    this.root = root;
  }

  path(...parts: string[]): string {
    return join(this.root, ...parts);
  }

  exists(relative: string): boolean {
    return existsSync(this.path(relative));
  }

  async readJson<T>(relative: string): Promise<T> {
    if (!this.exists(relative)) throw new Error(`The run folder has no ${relative}. Run the stage that writes it first.`);
    return readJson<T>(this.path(relative));
  }

  async readText(relative: string): Promise<string> {
    return readFile(this.path(relative), "utf8");
  }

  async writeJson(relative: string, data: unknown): Promise<string> {
    await writeJson(this.path(relative), data);
    return relative;
  }

  async writeText(relative: string, text: string): Promise<string> {
    await writeText(this.path(relative), text);
    return relative;
  }

  async remove(relative: string): Promise<void> {
    await rm(this.path(relative), { recursive: true, force: true });
  }

  async load(defaults: { model: string; form: Form; validator: string }): Promise<Manifest> {
    if (this.manifest) return this.manifest;
    if (this.exists("run.json")) {
      this.manifest = await this.readJson<Manifest>("run.json");
      const models = this.manifest.models ?? [this.manifest.model];
      if (!models.includes(defaults.model)) models.push(defaults.model);
      this.manifest.models = models;
      this.manifest.validator = defaults.validator;
      this.manifest.form = defaults.form;
    } else {
      const now = new Date().toISOString();
      this.manifest = { version: 1, createdAt: now, updatedAt: now, ...defaults, models: [defaults.model], stages: {}, visuals: {}, calls: [] };
    }
    await this.save();
    return this.manifest;
  }

  get current(): Manifest {
    if (!this.manifest) throw new Error("The run manifest is not loaded");
    return this.manifest;
  }

  save(): Promise<void> {
    const manifest = this.current;
    manifest.updatedAt = new Date().toISOString();
    const snapshot = JSON.stringify(manifest, null, 2);
    this.writing = this.writing.then(() => writeText(this.path("run.json"), `${snapshot}\n`));
    return this.writing;
  }

  supersede(match: (call: CallRecord) => boolean): void {
    for (const call of this.current.calls) if (match(call)) call.superseded = true;
  }

  async recordCall(record: ModelRecord, call: Omit<CallRecord, "file">): Promise<void> {
    const file = `model/${recordFileName(record.key)}`;
    await this.writeJson(file, record);
    this.current.calls.push({ ...call, file });
    await this.save();
  }
}
