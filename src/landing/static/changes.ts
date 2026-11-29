import type { Moment, Question } from "../../ask/types.js";
import { COLLECT_MODE, COLLECT_SUMMARY, COLLECTED_RESULT, feedbackText } from "../../changes/feedback.js";
import { MAX_CHANGES, MAX_SEND } from "../../changes/request.js";
import { differences, type Reviewed, type WorkSettings } from "../../changes/review.js";
import { isSendable } from "../../changes/shape.js";
import { currentChanges, type CurrentChange } from "../../changes/current.js";
import { editedText, recordArguments } from "../../changes/tool.js";
import type { ChangeRequest, ChangeUpdate } from "../../changes/types.js";
import type { Recap } from "../../recap.js";
import { randomHex, Refused } from "./http.js";
import type { ChangeCall } from "./protocol.js";
import type { Sent } from "./stream.js";

const STAGED_AGENT = { id: "staged", name: "The agent that built this", kind: "running" as const };

export const COLLECT_SETTINGS: WorkSettings = { mode: COLLECT_MODE, summary: COLLECT_SUMMARY, port: 0 };

export interface StaticChangesOptions {
  publish(sent: Sent): void;
  now?(): Date;
}

function stamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
}

export function pageOf(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return url;
  }
}

export function pictureOf(recap: Pick<Recap, "snapshots">, at: Moment): string | null {
  if (at.snapshotId === null) return null;
  return recap.snapshots.find((snapshot) => snapshot.id === at.snapshotId)?.file ?? null;
}

export class StaticChanges {
  private changes: ChangeRequest[] = [];

  constructor(private readonly options: StaticChangesOptions) {}

  list(): ChangeRequest[] {
    return [...this.changes];
  }

  initialEvents(): Sent[] {
    return this.changes.map((change) => ({ event: "change", data: change }));
  }

  add(recap: Recap, text: string, at: Moment, questionId: string | null = null): ChangeRequest {
    if (this.changes.filter(isSendable).length >= MAX_CHANGES) throw new Refused(429, `The list already holds ${MAX_CHANGES} change requests that wait to be sent. Send or remove some first.`);
    let id = randomHex(6);
    while (this.get(id)) id = randomHex(6);
    const change: ChangeRequest = {
      id,
      text,
      at: at.url ? { ...at, url: pageOf(at.url) } : at,
      picture: pictureOf(recap, at),
      questionId,
      notedAt: this.now().toISOString(),
      status: "noted",
      result: null,
      attempts: 0,
      uncertain: false,
    };
    this.changes.push(change);
    this.publish(change);
    return change;
  }

  record(recap: Recap, question: Question, args: Record<string, unknown>): ChangeRequest | null {
    if (question.status !== "answering") return null;
    let text: string;
    try {
      text = recordArguments(args);
    } catch {
      return null;
    }
    const same = this.changes.find((change) => change.text === text);
    if (same && same.questionId === question.id) return null;
    if (same) {
      same.questionId = question.id;
      same.status = "noted";
      same.result = null;
      this.publish(same);
      return same;
    }
    try {
      return this.add(recap, text, question.at, question.id);
    } catch {
      return null;
    }
  }

  current(): CurrentChange[] {
    return currentChanges(this.changes);
  }

  answered(recap: Recap, question: Question, call: ChangeCall): ChangeRequest | null {
    if (call.kind === "record") return this.record(recap, question, { request: call.request, understood: call.understood });
    if (question.status !== "answering") return null;
    try {
      if (call.kind === "remove") return this.remove(call.id);
      const change = this.get(call.id);
      return change ? this.edit(call.id, editedText(change.text, call)) : null;
    } catch {
      return null;
    }
  }

  edit(id: string, text: string): ChangeRequest {
    const change = this.get(id);
    if (!change) throw new Refused(404, "No such change request");
    if (!isSendable(change)) throw new Refused(409, "A change request that was sent to the copy of the thread can no longer be edited.");
    change.text = text;
    this.publish(change);
    return change;
  }

  remove(id: string): ChangeRequest {
    const change = this.get(id);
    if (!change) throw new Refused(404, "No such change request");
    if (!isSendable(change)) throw new Refused(409, "A change request that was sent to the copy of the thread stays in the list.");
    this.changes = this.changes.filter((candidate) => candidate.id !== id);
    this.publish({ ...change, removed: true });
    return change;
  }

  send(recap: Recap, reviewed: Reviewed[], mode: string, prompt: string): string {
    const ids = reviewed.map((item) => item.id);
    if (ids.length === 0) throw new Refused(400, "Choose at least one change request to send.");
    if (new Set(ids).size !== ids.length) throw new Refused(400, "A change request is listed twice.");
    if (ids.length > MAX_SEND) throw new Refused(400, `At most ${MAX_SEND} change requests can be sent at once.`);
    const changed = differences(reviewed, this.changes);
    if (changed.length > 0) throw new Refused(409, "The list changed after you reviewed it. Read it again before you send it.", { changed });
    if (mode !== COLLECT_MODE) {
      throw new Refused(409, "On this page change requests now go to the recapp team, not to the copy of the thread. Read it again before you send it.", { mode: COLLECT_MODE, summary: COLLECT_SUMMARY });
    }
    const changes = ids.map((id) => this.get(id) as ChangeRequest);
    const text = feedbackText(recap, changes);
    if (text !== prompt) throw new Refused(409, "What the recapp team would receive is no longer what you reviewed. Read it again before you send it.", { prompt: text });
    for (const change of changes) {
      change.status = "collected";
      change.result = COLLECTED_RESULT;
      change.uncertain = false;
    }
    for (const change of changes) this.publish(change);
    return `${stamp(this.now())}-${recap.id}-${randomHex(3)}`;
  }

  progress(questionId: string, status: "sent" | "working" | "done", result: string): void {
    const change = [...this.changes].reverse().find((candidate) => candidate.questionId === questionId);
    if (!change) return;
    change.status = status;
    change.agent = STAGED_AGENT;
    change.result = status === "done" && result !== "" ? result : null;
    change.uncertain = false;
    this.publish(change);
  }

  private get(id: string): ChangeRequest | null {
    return this.changes.find((change) => change.id === id) ?? null;
  }

  private now(): Date {
    return this.options.now?.() ?? new Date();
  }

  private publish(change: ChangeUpdate): void {
    this.options.publish({ event: "change", data: change });
  }
}
