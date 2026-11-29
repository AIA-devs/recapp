import { linesToSay } from "../pipeline/narration.js";
import { writtenBeats } from "../pipeline/script.js";
import { buildTimeline } from "../presentation.js";
import type { Recap } from "../recap.js";
import { entryIssues } from "../visuals/fill.js";
import type { Issue, Library } from "../visuals/library.js";
import type { Tour } from "./show.js";

function issueLine(issue: Issue): string {
  return `${issue.path === "" ? "" : `${issue.path}: `}${issue.message}${issue.hint ? ` ${issue.hint}` : ""}`;
}

export function visualProblems(tour: Tour, library: Library): { problems: string[]; warnings: string[] } {
  const problems: string[] = [];
  const warnings: string[] = [];
  tour.points.forEach((point, index) => {
    const visual = point.visual;
    if (!visual) return;
    if (!library.templates.some((entry) => entry.name === visual.template)) {
      problems.push(`Point ${index + 1}: the visuals library has no template "${visual.template}"`);
      return;
    }
    const entry = { point: index + 1, template: visual.template, data: visual.data, steps: visual.steps, beats: point.beats.map((beat) => ({ ...beat })) };
    const checked = entryIssues(entry, library, writtenBeats(point.beats));
    problems.push(...checked.issues.map((issue) => `Point ${index + 1}: ${issueLine(issue)}`));
    warnings.push(...checked.warnings.map((issue) => `Point ${index + 1}: ${issueLine(issue)}`));
  });
  return { problems, warnings };
}

export function builtProblems(recap: Recap, tour: Tour): string[] {
  const problems: string[] = [];
  for (const stage of recap.stages) {
    if (stage.status !== "done") problems.push(`The ${stage.name} stage is ${stage.status}${stage.error ? `: ${stage.error}` : ""}`);
  }
  const presentation = recap.presentation;
  if (!presentation || !recap.timeline) return problems.length > 0 ? problems : ["The recap has no show"];
  for (const failure of recap.failures) {
    const beat = presentation.points[failure.pointIndex]?.beats[failure.beatIndex];
    problems.push(`Point ${failure.pointIndex + 1}, "${beat?.text ?? "a step"}": ${failure.message}`);
  }
  tour.points.forEach((point, index) => {
    if (point.visual && !presentation.points[index]?.scene) problems.push(`Point ${index + 1} has no visual: ${recap.stages.find((stage) => stage.name === "visuals")?.note ?? "it was not drawn"}`);
  });
  const said = linesToSay(presentation);
  if (said.beyond > 0) problems.push(`${said.beyond} lines are beyond the limit of narration and would play without voice`);
  const clips = recap.narration?.clips ?? [];
  if (clips.length !== said.lines.length) {
    problems.push(`${said.lines.length - clips.length} of ${said.lines.length} lines have no recording: ${recap.stages.find((stage) => stage.name === "narration")?.note ?? "no narration"}`);
  }
  const expected = buildTimeline(presentation, recap.snapshots, recap.failures, clips, recap.timeline.pace ?? 1).duration;
  if (recap.timeline.duration !== expected) problems.push(`The timeline lasts ${recap.timeline.duration} ms, not the ${expected} ms its recordings, beats and pauses add up to`);
  return problems;
}
