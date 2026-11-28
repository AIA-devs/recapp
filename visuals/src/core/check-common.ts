import type { IssueSink, Path } from "./issues.js";
import { LIMITS } from "./limits.js";
import type { Patch } from "./state.js";
import { quote } from "./words.js";

export interface Limit {
  recommended: number;
  hard: number;
}

export function warnLength(sink: IssueSink, path: Path, value: string | null | undefined, limit: Limit, what: string): void {
  if (typeof value !== "string") return;
  if (value.length > limit.recommended && value.length <= limit.hard) {
    sink.warn(path, `${what} is ${String(value.length)} characters long; up to ${String(limit.recommended)} reads best.`, "Shorten it if you can.");
  }
}

export interface ObjectFieldsInput {
  label?: string | undefined;
  sublabel?: string | undefined;
  note?: string | undefined;
  ref?: readonly unknown[] | undefined;
  data?: Readonly<Record<string, string | number | boolean>> | undefined;
}

export function checkObjectFields(sink: IssueSink, path: Path, object: ObjectFieldsInput): void {
  warnLength(sink, [...path, "label"], object.label, LIMITS.label, "The label");
  warnLength(sink, [...path, "sublabel"], object.sublabel, LIMITS.sublabel, "The sublabel");
  warnLength(sink, [...path, "note"], object.note, LIMITS.note, "The note");
  if (object.ref && object.ref.length > LIMITS.refEntries.recommended) {
    sink.warn([...path, "ref"], `${String(object.ref.length)} code references; up to ${String(LIMITS.refEntries.recommended)} reads best.`, "Keep the most important ones.");
  }
  if (object.data) {
    const entries = Object.entries(object.data);
    if (entries.length > LIMITS.dataEntries.hard) {
      sink.error([...path, "data"], `"data" has ${String(entries.length)} entries; the limit is ${String(LIMITS.dataEntries.hard)}.`, "Keep the facts that matter for this explanation.");
    } else if (entries.length > LIMITS.dataEntries.recommended) {
      sink.warn([...path, "data"], `"data" has ${String(entries.length)} entries; up to ${String(LIMITS.dataEntries.recommended)} reads best.`);
    }
    for (const [key, value] of entries) {
      const text = String(value);
      if (text.length > LIMITS.valueText.hard) {
        sink.error([...path, "data", key], `The value of ${quote(key)} is ${String(text.length)} characters long as text; the limit is ${String(LIMITS.valueText.hard)}.`, "Shorten the value.");
      } else if (text.length > LIMITS.valueText.recommended) {
        sink.warn([...path, "data", key], `The value of ${quote(key)} is ${String(text.length)} characters long; up to ${String(LIMITS.valueText.recommended)} reads best.`);
      }
    }
  }
}

export interface StepTextsInput {
  say?: string | undefined;
  part?: string | undefined;
  title?: string | undefined;
  set?: Readonly<Record<string, Patch>> | undefined;
  callout?: readonly { at: string; text: string }[] | undefined;
}

export function checkStepTexts(sink: IssueSink, path: Path, step: StepTextsInput): void {
  warnLength(sink, [...path, "say"], step.say, LIMITS.say, "\"say\"");
  warnLength(sink, [...path, "part"], step.part, LIMITS.part, "\"part\"");
  warnLength(sink, [...path, "title"], step.title, LIMITS.stepTitle, "The title");
  for (const [id, patch] of Object.entries(step.set ?? {})) {
    warnLength(sink, [...path, "set", id, "badge"], patch.badge, LIMITS.badge, "The badge");
    warnLength(sink, [...path, "set", id, "label"], patch.label, LIMITS.label, "The label");
    warnLength(sink, [...path, "set", id, "sublabel"], patch.sublabel, LIMITS.sublabel, "The sublabel");
  }
  const callouts = step.callout ?? [];
  if (callouts.length > LIMITS.calloutsPerStep.recommended) {
    sink.warn([...path, "callout"], `${String(callouts.length)} callouts in one step; up to ${String(LIMITS.calloutsPerStep.recommended)} reads best.`, "Move some of them to another step.");
  }
  callouts.forEach((callout, index) => warnLength(sink, [...path, "callout", index, "text"], callout.text, LIMITS.calloutText, "The callout text"));
}

export function checkStepCount(sink: IssueSink, count: number, inDeck: boolean): void {
  const range = inDeck ? LIMITS.stepsInDeckRecommended : LIMITS.stepsRecommended;
  if (count < range.min || count > range.max) {
    sink.warn(["steps"], `The scene has ${String(count)} ${count === 1 ? "step" : "steps"}; ${String(range.min)} to ${String(range.max)} read best${inDeck ? " inside a deck" : ""}.`);
  }
}

export function formatSteps(indices: readonly number[]): string {
  const parts: string[] = [];
  let start = indices[0];
  let prev = start;
  const flush = () => {
    if (start === undefined || prev === undefined) return;
    parts.push(start === prev ? `steps[${String(start)}]` : `steps[${String(start)}] to steps[${String(prev)}]`);
  };
  for (let i = 1; i < indices.length; i++) {
    const value = indices[i];
    if (value === undefined || prev === undefined) continue;
    if (value === prev + 1) {
      prev = value;
    } else {
      flush();
      start = value;
      prev = value;
    }
  }
  flush();
  if (parts.length <= 1) return parts[0] ?? "";
  return `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1] ?? ""}`;
}

export function countLimit(sink: IssueSink, path: Path, count: number, limit: Limit, what: string, hint = "Split the picture into several scenes, or move details into an inner part."): void {
  if (count > limit.hard) sink.error(path, `${String(count)} ${what}; the limit is ${String(limit.hard)}.`, hint);
  else if (count > limit.recommended) sink.warn(path, `${String(count)} ${what}; up to ${String(limit.recommended)} reads best.`);
}

export function derivedLineId(from: string, to: string): string {
  return `${from}->${to}`;
}

export interface LineInput {
  id?: string | undefined;
  from: string;
  to: string;
}

export function checkParallelLines(sink: IssueSink, path: Path, lines: readonly LineInput[], noun = "edge", field = "edges"): void {
  const byPair = new Map<string, number[]>();
  lines.forEach((line, index) => {
    const key = `${line.from}\u0000${line.to}`;
    byPair.set(key, [...(byPair.get(key) ?? []), index]);
  });
  for (const indices of byPair.values()) {
    if (indices.length < 2) continue;
    for (const index of indices) {
      const line = lines[index];
      if (!line || line.id !== undefined) continue;
      sink.error(
        [...path, field, index, "id"],
        `Several ${noun}s go from ${quote(line.from)} to ${quote(line.to)}, so each of them needs an explicit "id".`,
        `Add "id" to this ${noun}, for example ${quote(`${line.from}-${line.to}-${String(indices.indexOf(index) + 1)}`)}, and use that id in the steps.`,
      );
    }
  }
}
