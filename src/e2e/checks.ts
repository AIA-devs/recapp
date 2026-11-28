import { beforeFileFor, POINT_GAP_MS, type ActionName, type Snapshot } from "../presentation.js";
import type { Recap } from "../recap.js";

export const MIN_SNAPSHOTS = 3;
export const FIRST_FRAME_WITHIN_MS = 15_000;

const OTHER_SCRIPTS = /[\u0370-\u03FF\u0400-\u04FF\u0590-\u05FF\u0600-\u06FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]/;
const COMMON_ENGLISH = /\b(the|a|an|and|is|are|was|it|to|of|in|you|on|for|with|that|this|not)\b/gi;

function short(text: string): string {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > 80 ? `${line.slice(0, 77)}...` : line;
}

function beatName(pointIndex: number, beatIndex: number): string {
  return `${pointIndex + 1}.${beatIndex + 1}`;
}

export function briefProblems(recap: Recap, expectedRequests: number): string[] {
  const problems: string[] = [];
  if (recap.requests.length !== expectedRequests) {
    problems.push(`The thread has ${expectedRequests} messages from the person, but RECAPP found ${recap.requests.length}`);
  }
  const brief = recap.brief;
  if (!brief) return [...problems, "There is no brief"];
  if (brief.items.length === 0) problems.push("The brief has no items");
  const known = new Set(recap.requests.map((request) => request.index));
  const covered = new Set(brief.items.flatMap((item) => item.sourceMessages));
  for (const request of recap.requests) {
    if (!covered.has(request.index)) problems.push(`No brief item covers message ${request.index}: "${short(request.text)}"`);
  }
  for (const item of brief.items) {
    if (item.sourceMessages.length === 0) problems.push(`The brief item "${short(item.request)}" names no message`);
    for (const index of item.sourceMessages) {
      if (!known.has(index)) problems.push(`The brief item "${short(item.request)}" names message ${index}, which does not exist`);
    }
  }
  if (brief.run.kind === "none" || brief.run.url === "") problems.push("The brief does not say how to run the product");
  return problems;
}

export function timelineProblems(recap: Recap): string[] {
  const { presentation, timeline, snapshots, failures } = recap;
  if (!presentation) return ["There is no show"];
  if (!timeline) return ["There is no timeline"];
  const problems: string[] = [];
  const beats = presentation.points.flatMap((point, pointIndex) =>
    point.beats.map((beat, beatIndex) => ({ pointIndex, beatIndex, kind: beat.kind })),
  );
  const byId = new Map(snapshots.map((snapshot) => [snapshot.id, snapshot]));

  snapshots.forEach((snapshot, index) => {
    if (snapshot.id !== index) problems.push(`Snapshot ${index} has id ${snapshot.id}`);
    if (snapshot.file !== `${String(snapshot.id).padStart(4, "0")}.png`) problems.push(`Snapshot ${snapshot.id} is stored as ${snapshot.file}`);
    const beat = presentation.points[snapshot.pointIndex]?.beats[snapshot.beatIndex];
    if (beat?.kind !== "do") problems.push(`Snapshot ${snapshot.id} belongs to ${beatName(snapshot.pointIndex, snapshot.beatIndex)}, which is not an action`);
  });

  if (timeline.segments.length !== beats.length) {
    problems.push(`The timeline has ${timeline.segments.length} segments for ${beats.length} beats`);
  }
  let clock = 0;
  let lastSnapshot = -1;
  timeline.segments.forEach((segment, index) => {
    const beat = beats[index];
    const name = beatName(segment.pointIndex, segment.beatIndex);
    if (beat && (segment.pointIndex !== beat.pointIndex || segment.beatIndex !== beat.beatIndex)) {
      problems.push(`Segment ${index} is for beat ${name}, expected ${beatName(beat.pointIndex, beat.beatIndex)}`);
    }
    if (beat && segment.kind !== beat.kind) problems.push(`Segment ${index} is a "${segment.kind}" but beat ${name} is a "${beat.kind}"`);
    const previous = timeline.segments[index - 1];
    if (previous && previous.pointIndex !== segment.pointIndex) clock += POINT_GAP_MS;
    if (segment.start !== clock) problems.push(`Segment ${index} starts at ${segment.start} ms instead of ${clock} ms`);
    if (!(segment.end > segment.start)) problems.push(`Segment ${index} has no length`);
    clock = segment.end;
    if (segment.snapshotId !== null) {
      if (!byId.has(segment.snapshotId)) problems.push(`Segment ${index} shows snapshot ${segment.snapshotId}, which does not exist`);
      if (segment.snapshotId < lastSnapshot) problems.push(`Segment ${index} goes back to snapshot ${segment.snapshotId}`);
      lastSnapshot = segment.snapshotId;
    }
    const failed = failures.some((failure) => failure.pointIndex === segment.pointIndex && failure.beatIndex === segment.beatIndex);
    if (segment.failed !== failed) problems.push(`Segment ${index} is marked ${segment.failed ? "failed" : "fine"} but the step ${failed ? "failed" : "worked"}`);
    if (segment.kind === "do" && !segment.failed) {
      const own = snapshots.find((snapshot) => snapshot.pointIndex === segment.pointIndex && snapshot.beatIndex === segment.beatIndex);
      if (!own) problems.push(`The action ${name} has no snapshot`);
      else if (segment.snapshotId !== own.id) problems.push(`The action ${name} shows snapshot ${segment.snapshotId} instead of its own ${own.id}`);
    }
  });
  if (timeline.duration !== clock) problems.push(`The timeline lasts ${timeline.duration} ms but its segments end at ${clock} ms`);

  if (timeline.points.length !== presentation.points.length) {
    problems.push(`The timeline has ${timeline.points.length} points for ${presentation.points.length} in the show`);
  }
  timeline.points.forEach((range, pointIndex) => {
    const own = timeline.segments.filter((segment) => segment.pointIndex === pointIndex);
    const first = own[0];
    const last = own[own.length - 1];
    if (!first || !last) {
      problems.push(`Point ${pointIndex + 1} has no segments`);
      return;
    }
    const end = last === timeline.segments[timeline.segments.length - 1] ? last.end : last.end + POINT_GAP_MS;
    if (range.start !== first.start || range.end !== end) {
      problems.push(`Point ${pointIndex + 1} spans ${range.start}-${range.end} ms but its segments and the pause after them span ${first.start}-${end} ms`);
    }
  });
  return problems;
}

export interface Expected {
  requests: number;
  english: boolean;
}

export function recapProblems(recap: Recap, expected: Expected): string[] {
  const problems: string[] = [];
  for (const stage of recap.stages) {
    if (stage.status !== "done") problems.push(`The ${stage.name} stage is ${stage.status}${stage.error ? `: ${stage.error}` : ""}`);
  }
  if (problems.length > 0) return problems;
  problems.push(...briefProblems(recap, expected.requests));
  problems.push(...snapshotProblems(recap));
  for (const failure of recap.failures) problems.push(`Step ${beatName(failure.pointIndex, failure.beatIndex)} failed: ${failure.message}`);
  problems.push(...timelineProblems(recap), ...beforeFrameProblems(recap), ...firstFrameProblems(recap));
  if (expected.english) problems.push(...languageProblems(recap));
  return problems;
}

export function snapshotProblems(recap: Recap): string[] {
  const problems: string[] = [];
  const product = recap.product;
  if (!product) return ["The recap does not record the address of the product RECAPP started"];
  const origin = new URL(product.url).origin;
  if (recap.snapshots.length < MIN_SNAPSHOTS) problems.push(`Only ${recap.snapshots.length} snapshots, expected at least ${MIN_SNAPSHOTS}`);
  for (const snapshot of recap.snapshots) {
    const shown = URL.canParse(snapshot.url) ? new URL(snapshot.url).origin : snapshot.url;
    if (shown !== origin) problems.push(`Snapshot ${snapshot.id} shows ${snapshot.url}, which is not the product at ${product.url}`);
    if (snapshot.status === null) problems.push(`Snapshot ${snapshot.id} was taken before the product answered any page`);
    else if (snapshot.status >= 400) problems.push(`Snapshot ${snapshot.id} shows an error page: the product answered ${snapshot.status} for ${snapshot.url}`);
  }
  return problems;
}

const TARGETED: ReadonlySet<ActionName | ""> = new Set(["click", "fill", "select", "hover"]);

export function beforeFrameProblems(recap: Recap): string[] {
  const problems: string[] = [];
  for (const snapshot of recap.snapshots) {
    const beat = recap.presentation?.points[snapshot.pointIndex]?.beats[snapshot.beatIndex];
    if (!beat || !TARGETED.has(beat.action)) continue;
    const name = beatName(snapshot.pointIndex, snapshot.beatIndex);
    const before = snapshot.before ?? null;
    if (!before) problems.push(`The action ${name} "${short(beat.text)}" has no frame from just before it`);
    else if (before.file !== beforeFileFor(snapshot.file)) problems.push(`The frame before action ${name} is stored as ${before.file}`);
  }
  return problems;
}

export function firstFrameProblems(recap: Recap): string[] {
  if (recap.brief?.run.kind !== "web_app") return [];
  const segments = recap.timeline?.segments ?? [];
  const first = segments.find((segment) => segment.snapshotId !== null);
  if (!first) return ["The show never puts the product on screen"];
  if (first.end > FIRST_FRAME_WITHIN_MS) {
    return [`The product first appears ${Math.round(first.end / 1000)} s into the show, later than ${FIRST_FRAME_WITHIN_MS / 1000} s`];
  }
  return [];
}

export function looksEnglish(text: string): boolean {
  if (OTHER_SCRIPTS.test(text)) return false;
  const letters = text.match(/\p{L}/gu) ?? [];
  if (letters.length === 0) return true;
  const latin = letters.filter((letter) => /[A-Za-z]/.test(letter)).length;
  if (latin / letters.length < 0.97) return false;
  const words = text.split(/\s+/).filter(Boolean).length;
  const common = (text.match(COMMON_ENGLISH) ?? []).length;
  return words < 12 || common / words >= 0.05;
}

const OFFER = /\b(let me know|if you(?:'d| would)? (?:like|want|prefer)|would you like|do you want|want me to|shall i|i can (?:also |then )?(?:note|change|show|add|make|walk|take|point)|happy to|feel free)\b/i;
const SENTENCE_END = /[.!?…]+["'”’)\]]*(?:\s+|$)/;

export function sentencesOf(text: string): string[] {
  return text
    .split(SENTENCE_END)
    .map((sentence) => sentence.trim())
    .filter((sentence) => /\p{L}/u.test(sentence));
}

export function endsWithOffer(answer: string): boolean {
  const sentences = sentencesOf(answer);
  const last = sentences[sentences.length - 1] ?? "";
  return OFFER.test(last) || /\?\s*$/.test(answer.trim());
}

export const SHORT_ANSWER_SENTENCES = 3;
export const SHORT_ANSWER_CHARS = 450;

export function shortAnswerProblems(question: string, answer: string): string[] {
  const problems: string[] = [];
  const sentences = sentencesOf(answer);
  if (sentences.length > SHORT_ANSWER_SENTENCES || answer.trim().length > SHORT_ANSWER_CHARS) {
    problems.push(`The answer to "${question}" is not short: ${sentences.length} sentences and ${answer.trim().length} characters`);
  }
  if (endsWithOffer(answer)) problems.push(`The answer to "${question}" ends with an offer or a question back: "${sentences[sentences.length - 1] ?? answer.trim()}"`);
  if (/^\s*(?:[-*#>]|\d+[.)]\s)|```|\*\*/m.test(answer)) problems.push(`The answer to "${question}" uses lists, headings or code marks, which cannot be read aloud`);
  return problems;
}

export function languageProblems(recap: Recap): string[] {
  const brief = recap.brief;
  const parts: [string, string][] = [];
  if (brief) {
    parts.push(["the brief's title and summary", `${brief.title}. ${brief.summary}`]);
    parts.push(["the brief's items", brief.items.map((item) => `${item.request}. ${item.result}. ${item.evidence}`).join(" ")]);
    parts.push(["the decisions", brief.decisions.map((entry) => `${entry.decision}. ${entry.reason}`).join(" ")]);
    parts.push(["the questions", brief.questions.map((entry) => `${entry.question} ${entry.answer}`).join(" ")]);
    parts.push(["the risks", brief.risks.join(" ")]);
  }
  for (const [index, point] of (recap.presentation?.points ?? []).entries()) {
    const said = point.beats.filter((beat) => beat.kind === "say").map((beat) => beat.text);
    parts.push([`the narration of point ${index + 1}`, [point.title, ...said].join(". ")]);
  }
  return parts
    .filter(([, text]) => !looksEnglish(text))
    .map(([where, text]) => `The recap of an English thread is not in English in ${where}: "${short(text)}"`);
}

export function recapWarnings(recap: Recap): string[] {
  const warnings: string[] = [];
  if (recap.product && recap.product.port === null) {
    warnings.push(`The copy did not name the variable that sets the port, so RECAPP used ${recap.product.url} as given`);
  }
  if (recap.product && !recap.product.ownerChecked) {
    warnings.push(`RECAPP could not check that the process answering at ${recap.product.url} is the one it started`);
  }
  return warnings;
}

export interface SeekTarget {
  time: number;
  segmentIndex: number;
  pointIndex: number;
  snapshot: Snapshot;
  text: string;
}

export const DO_SETTLED_AT = 0.9;

export function seekTargets(recap: Recap): SeekTarget[] {
  const { presentation, timeline, snapshots } = recap;
  if (!presentation || !timeline) return [];
  const byId = new Map(snapshots.map((snapshot) => [snapshot.id, snapshot]));
  const hidden = new Set(
    presentation.points.flatMap((point, index) => {
      const picture = Boolean(point.scene) || (point.visual.kind === "mermaid" && point.visual.source.trim() !== "");
      return picture && !point.beats.some((beat) => beat.kind === "do") ? [index] : [];
    }),
  );
  const targets = (kind: "say" | "do", at: number): SeekTarget[] =>
    timeline.segments.flatMap((segment, segmentIndex) => {
      if (segment.kind !== kind || segment.failed || segment.snapshotId === null || hidden.has(segment.pointIndex)) return [];
      const snapshot = byId.get(segment.snapshotId);
      const beat = presentation.points[segment.pointIndex]?.beats[segment.beatIndex];
      if (!snapshot || !beat) return [];
      const time = Math.round(segment.start + (segment.end - segment.start) * at);
      return [{ time, segmentIndex, pointIndex: segment.pointIndex, snapshot, text: beat.text }];
    });
  const said = targets("say", 0.5);
  if (new Set(said.map((target) => target.snapshot.id)).size >= 2) return said;
  return [...said, ...targets("do", DO_SETTLED_AT)].sort((a, b) => a.time - b.time);
}

export function seekBackPair(targets: SeekTarget[]): { later: SeekTarget; earlier: SeekTarget } | null {
  const later = targets[targets.length - 1];
  if (!later) return null;
  const before = targets.filter((target) => target.time < later.time && target.snapshot.id !== later.snapshot.id);
  const elsewhere = before.filter((target) => target.snapshot.url !== later.snapshot.url);
  const earlier = elsewhere[0] ?? before[0];
  return earlier ? { later, earlier } : null;
}
