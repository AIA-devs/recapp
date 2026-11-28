import { randomBytes } from "node:crypto";
import { copyFile, mkdir, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Moment } from "../ask/types.js";
import type { Recap } from "../recap.js";
import { COLLECT_MODE } from "./feedback.js";

export const CHANGES_VARIABLE = "RECAPP_CHANGES";
export const FEEDBACK_DIR = "feedback";
export const FEEDBACK_FILE = "feedback.json";

export interface CollectedChange {
  id: string;
  text: string;
  at: Moment;
  picture: string | null;
}

export interface Feedback {
  id: string;
  recapId: string;
  title: string | null;
  sentAt: string;
  text: string;
  requests: (CollectedChange & { point: string | null })[];
}

export function collecting(env: NodeJS.ProcessEnv = process.env): boolean {
  return (env[CHANGES_VARIABLE] ?? "").trim().toLowerCase() === COLLECT_MODE;
}

function stamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
}

export async function keepFeedback(
  home: string,
  recap: Recap,
  pictures: string,
  changes: CollectedChange[],
  text: string,
  now: Date = new Date(),
): Promise<Feedback> {
  const id = `${stamp(now)}-${recap.id}-${randomBytes(3).toString("hex")}`;
  const dir = join(home, FEEDBACK_DIR, id);
  await mkdir(dir, { recursive: true });
  const requests: Feedback["requests"] = [];
  for (const change of changes) {
    let picture: string | null = null;
    if (change.picture) {
      picture = await copyFile(join(pictures, change.picture), join(dir, change.picture)).then(
        () => change.picture,
        () => null,
      );
    }
    const point = recap.presentation?.points[change.at.pointIndex]?.title ?? null;
    requests.push({ id: change.id, text: change.text, at: change.at, picture, point });
  }
  const feedback: Feedback = { id, recapId: recap.id, title: recap.brief?.title ?? null, sentAt: now.toISOString(), text, requests };
  const target = join(dir, FEEDBACK_FILE);
  await writeFile(`${target}.tmp`, JSON.stringify(feedback, null, 2));
  await rename(`${target}.tmp`, target);
  return feedback;
}
