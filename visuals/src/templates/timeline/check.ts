import { checkObjectFields, checkStepCount, countLimit, warnLength } from "../../core/check-common.js";
import { formatPath, type IssueSink, type PathPart } from "../../core/issues.js";
import { LIMITS } from "../../core/limits.js";
import { StepMachine } from "../../core/machine.js";
import type { CheckContext } from "../../core/template.js";
import { capitalise, didYouMean, quote, quoteList } from "../../core/words.js";
import { TIMELINE_LIMITS } from "./limits.js";
import { TimelineModel, type SpanTime } from "./model.js";
import { shortText } from "./numbers.js";
import { CLOCK_PATTERN, type TimelineSceneInput } from "./schema.js";
import { timelineHooks } from "./state.js";
import type { TimelineScene } from "./types.js";

const ACTIVE_HINT = "The now line shows which spans are running. Use \"busy\", \"ok\", \"error\" or \"off\".";
const HIDDEN_LANE = /^"([^"]+)" cannot be shown here: its lane "([^"]+)" is hidden at this step\.$/;
const FROM_ZERO = "Times count from 0: \"start\", \"end\" and \"time\" are numbers of at least 0 in the scene's unit.";

function joinHint(...parts: (string | undefined)[]): string {
  return parts.filter((part): part is string => part !== undefined && part !== "").join(" ");
}

function listOf(ids: readonly string[]): string {
  return ids.join(", ");
}

function checkReference(sink: IssueSink, model: TimelineModel, path: PathPart[], id: string, wanted: "lane" | "group", owner: string): void {
  const pool = wanted === "lane" ? model.lanes : model.groups;
  if (pool.includes(id)) return;
  const noun = capitalise(wanted);
  const object = model.get(id);
  if (pool.length === 0) {
    sink.error(path, `No ${wanted} with id ${quote(id)}: the scene has no "${wanted}s".`, `Add a ${wanted} with the id ${quote(id)} to "${wanted}s", or remove "${wanted}" from this ${owner}.`);
    return;
  }
  if (object) {
    sink.error(path, `${quote(id)} is ${object.type === "event" ? "an" : "a"} ${object.type}, not a ${wanted}.`, `${noun}s: ${listOf(pool)}.`);
    return;
  }
  sink.error(path, `No ${wanted} with id ${quote(id)}.`, joinHint(didYouMean(id, pool), `${noun}s: ${listOf(pool)}.`));
}

function checkContiguous(sink: IssueSink, scene: TimelineScene, group: string): void {
  const indices = scene.lanes.flatMap((lane, i) => (lane.group === group ? [i] : []));
  const first = indices[0];
  const last = indices[indices.length - 1];
  if (first === undefined || last === undefined || last - first + 1 === indices.length) return;
  const runs: { inside: boolean; ids: string[]; start: number }[] = [];
  for (let i = first; i <= last; i++) {
    const lane = scene.lanes[i];
    if (!lane) continue;
    const inside = lane.group === group;
    const run = runs[runs.length - 1];
    if (run && run.inside === inside) run.ids.push(lane.id);
    else runs.push({ inside, ids: [lane.id], start: i });
  }
  const firstRun = runs[0];
  const stray = runs.find((run, i) => i > 0 && run.inside);
  if (!firstRun || !stray) return;
  const listed = runs.map((run) => quoteList(run.ids)).join(", then ");
  sink.error(["lanes", stray.start, "group"], `Lanes of group ${quote(group)} are not listed together: ${listed}.`, `Move ${quote(stray.ids[0] ?? "")} next to ${quote(firstRun.ids[firstRun.ids.length - 1] ?? "")} in "lanes".`);
}

function checkStructure(model: TimelineModel, scene: TimelineScene, sink: IssueSink): void {
  for (const duplicate of model.index.duplicates) {
    sink.error([...duplicate.path, "id"], `The id ${quote(duplicate.id)} is already used at ${formatPath(duplicate.first)}.`, "Ids are unique in the whole scene: groups, lanes, spans and events together. Rename one of the two.");
  }
  countLimit(sink, ["lanes"], scene.lanes.length, TIMELINE_LIMITS.lanes, "lanes", "Merge lanes whose work the story does not tell apart, or split the picture into two scenes.");
  countLimit(sink, ["groups"], scene.groups.length, TIMELINE_LIMITS.groups, "groups", "Use two groups, before and after, or move the same spans with \"times\" instead.");
  countLimit(sink, ["spans"], scene.spans.length, TIMELINE_LIMITS.spans, "spans", "Merge short spans into one, or split the picture into two scenes.");
  countLimit(sink, ["events"], scene.events.length, TIMELINE_LIMITS.events, "events", "Keep the moments the story names.");
  scene.groups.forEach((group, i) => checkObjectFields(sink, ["groups", i], group));
  scene.lanes.forEach((lane, i) => {
    checkObjectFields(sink, ["lanes", i], lane);
    if (lane.group !== undefined) checkReference(sink, model, ["lanes", i, "group"], lane.group, "group", "lane");
    const count = scene.spans.filter((span) => span.lane === lane.id).length;
    if (count > TIMELINE_LIMITS.spansPerLane.hard) {
      sink.error(["lanes", i], `Lane ${quote(lane.id)} holds ${String(count)} spans; the limit is ${String(TIMELINE_LIMITS.spansPerLane.hard)}.`, "Merge spans that follow each other into one, or move some into another lane.");
    } else if (count > TIMELINE_LIMITS.spansPerLane.recommended) {
      sink.warn(["lanes", i], `Lane ${quote(lane.id)} holds ${String(count)} spans; up to ${String(TIMELINE_LIMITS.spansPerLane.recommended)} reads best.`, "Merge spans that follow each other into one, or move some into another lane.");
    }
  });
  scene.spans.forEach((span, i) => {
    checkObjectFields(sink, ["spans", i], span);
    checkReference(sink, model, ["spans", i, "lane"], span.lane, "lane", "span");
  });
  scene.events.forEach((event, i) => {
    checkObjectFields(sink, ["events", i], event);
    if (event.lane !== undefined) checkReference(sink, model, ["events", i, "lane"], event.lane, "lane", "event");
  });
  for (const group of model.groups) checkContiguous(sink, scene, group);
}

function checkClock(scene: TimelineScene, sink: IssueSink): void {
  const clock = scene.clock;
  if (clock === undefined) return;
  if (!CLOCK_PATTERN.test(clock)) {
    sink.error(["clock"], `"clock" must be a time of day written "HH:MM", from "00:00" to "23:59", not ${quote(clock)}.`, "Write the time of day at time 0, for example \"02:00\", or leave \"clock\" out.");
    return;
  }
  if (scene.unit !== "min" && scene.unit !== "h") {
    sink.error(["clock"], "\"clock\" needs the unit \"min\" or \"h\".", "Write times in minutes or hours from the clock time, or leave \"clock\" out.");
  }
}

function patchExample(model: TimelineModel, id: string): string {
  if (model.typeOf(id) === "event") {
    const time = model.scene.events.find((event) => event.id === id)?.time ?? 0;
    return `{ "time": ${shortText(time)} }`;
  }
  const span = model.scene.spans.find((candidate) => candidate.id === id);
  return `{ "start": ${shortText(span?.start ?? 0)}, "end": ${shortText(span?.end ?? 1)} }`;
}

function checkStepFields(model: TimelineModel, scene: TimelineScene, sink: IssueSink): void {
  const timed = [...model.spans, ...model.events];
  scene.steps.forEach((step, s) => {
    const base: PathPart[] = ["steps", s];
    if (typeof step.now === "number" && step.now < 0) sink.error([...base, "now"], "\"now\" must be a number of at least 0, or null.", `${shortText(step.now)} is before the start of the axis. ${FROM_ZERO}`);
    const entries = Object.entries(step.times ?? {});
    if (entries.length > TIMELINE_LIMITS.timesPerStep.hard) {
      sink.error([...base, "times"], `"times" has ${String(entries.length)} entries; the limit is ${String(TIMELINE_LIMITS.timesPerStep.hard)}.`, "Move fewer spans and events in one step.");
    } else if (entries.length > TIMELINE_LIMITS.timesPerStep.recommended) {
      sink.warn([...base, "times"], `"times" has ${String(entries.length)} entries; up to ${String(TIMELINE_LIMITS.timesPerStep.recommended)} reads best.`, "Move the spans of one change in one step and the rest in the next.");
    }
    for (const [id, patch] of entries) {
      const path: PathPart[] = [...base, "times", id];
      const type = model.typeOf(id);
      if (type === undefined) {
        sink.error(path, `No span or event with id ${quote(id)}.`, joinHint(didYouMean(id, timed), timed.length > 0 ? `Spans and events: ${listOf(timed)}.` : "The scene has no spans or events."));
        continue;
      }
      if (type === "lane" || type === "group") {
        const parts = type === "lane" ? [...model.spansOf(id), ...model.eventsOf(id)] : model.lanesOf(id).flatMap((lane) => [...model.spansOf(lane), ...model.eventsOf(lane)]);
        sink.error(path, `"times" moves spans and events, and ${quote(id)} is a ${type}.`, parts.length > 0 ? `Name its spans and events one by one: ${listOf(parts)}.` : `The ${type} holds no spans or events to move.`);
        continue;
      }
      if (patch === null) continue;
      const keys = Object.keys(patch);
      if (type === "event" && (patch.start !== undefined || patch.end !== undefined)) {
        sink.error(path, `"times.${id}" is an event; it takes "time" only.`, `Write ${patchExample(model, id)}.`);
      } else if (type === "span" && patch.time !== undefined) {
        sink.error(path, `"times.${id}" is a span; it takes "start" and "end" only.`, `Write ${patchExample(model, id)}, or leave out the one that stays.`);
      } else if (keys.length === 0) {
        sink.error(path, `"times.${id}" is empty.`, type === "event" ? `Write ${patchExample(model, id)}, or null to return the event to its definition.` : `Give the span a new "start", "end" or both, as in ${patchExample(model, id)}, or write null to return it to its definition.`);
      }
    }
  });
}

function overlap(a: SpanTime, b: SpanTime): boolean {
  return a.start < b.end && b.start < a.end;
}

function range(time: SpanTime): string {
  return `${shortText(time.start)} to ${shortText(time.end)}`;
}

function checkDefinitions(scene: TimelineScene, sink: IssueSink): boolean {
  const before = sink.errors.length;
  scene.spans.forEach((span, i) => {
    if (span.start < 0) sink.error(["spans", i, "start"], `Span ${quote(span.id)} starts at ${shortText(span.start)}, before 0.`, FROM_ZERO);
    if (span.end <= span.start) {
      sink.error(["spans", i, "end"], span.end === span.start ? `Span ${quote(span.id)} ends at ${shortText(span.end)}, where it starts.` : `Span ${quote(span.id)} ends at ${shortText(span.end)}, before it starts at ${shortText(span.start)}.`, "\"end\" must be greater than \"start\". A moment with no length is an event.");
    }
  });
  scene.events.forEach((event, i) => {
    if (event.time < 0) sink.error(["events", i, "time"], `Event ${quote(event.id)} is at ${shortText(event.time)}, before 0.`, FROM_ZERO);
  });
  return sink.errors.length === before;
}

function stepTimesValid(model: TimelineModel, step: number, sink: IssueSink): boolean {
  const before = sink.errors.length;
  const lasting = model.lasting(step);
  for (const id of lasting.named) {
    const path: PathPart[] = ["steps", step, "times", id];
    const span = lasting.spans.get(id);
    if (span) {
      if (span.start < 0) sink.error(path, `"times" moves span ${quote(id)} to start at ${shortText(span.start)}, before 0.`, FROM_ZERO);
      if (span.end <= span.start) {
        sink.error(path, `"times" makes span ${quote(id)} end at ${shortText(span.end)}, ${span.end === span.start ? "where it starts" : `before it starts at ${shortText(span.start)}`}.`, "\"end\" must be greater than \"start\". A key left out keeps its value from the step before.");
      }
      continue;
    }
    const time = lasting.events.get(id);
    if (time !== undefined && time < 0) sink.error(path, `"times" moves event ${quote(id)} to ${shortText(time)}, before 0.`, FROM_ZERO);
  }
  return sink.errors.length === before;
}

function pathOfSpan(model: TimelineModel, step: number, id: string, other: string): PathPart[] {
  if (step < 0) {
    const index = Math.max(model.scene.spans.findIndex((span) => span.id === id), model.scene.spans.findIndex((span) => span.id === other));
    return ["spans", index];
  }
  const named = model.lasting(step).named;
  return ["steps", step, "times", named.includes(id) ? id : other];
}

function checkLanes(model: TimelineModel, sink: IssueSink): void {
  const reported = new Set<string>();
  const initial = model.lasting(-1).spans;
  for (let step = -1; step < model.scene.steps.length; step++) {
    const lasting = model.lasting(step);
    if (step >= 0 && lasting.named.length === 0) continue;
    if (step >= 0 && !stepTimesValid(model, step, sink)) continue;
    const at = step < 0 ? "" : ` at steps[${String(step)}]`;
    for (const lane of model.lanes) {
      const laneLabel = model.get(lane)?.label ?? lane;
      const ids = model.spansOf(lane);
      for (let i = 0; i < ids.length; i++) {
        for (let j = i + 1; j < ids.length; j++) {
          const a = ids[i] as string;
          const b = ids[j] as string;
          if (step >= 0 && !lasting.named.includes(a) && !lasting.named.includes(b)) continue;
          const ta = lasting.spans.get(a);
          const tb = lasting.spans.get(b);
          const ia = initial.get(a);
          const ib = initial.get(b);
          if (!ta || !tb || !ia || !ib) continue;
          const key = `${a}\u0000${b}`;
          if (reported.has(key)) continue;
          const [first, second] = ia.start <= ib.start ? [a, b] : [b, a];
          const tFirst = lasting.spans.get(first) as SpanTime;
          const tSecond = lasting.spans.get(second) as SpanTime;
          if (overlap(ta, tb)) {
            reported.add(key);
            sink.error(pathOfSpan(model, step, b, a), `Spans ${quote(first)} and ${quote(second)} overlap in lane ${quote(lane)}${at}: ${range(tFirst)} and ${range(tSecond)}.`, `Put one of them in another lane, or change its times so that one ends before the other starts. Work that runs at the same time as other work in ${quote(laneLabel)} goes into a lane of its own.`);
          } else if (step >= 0 && tFirst.start >= tSecond.end) {
            reported.add(key);
            const moved = lasting.named.includes(first) ? first : second;
            const passed = moved === first ? second : first;
            sink.error(pathOfSpan(model, step, moved, passed), `"times" moves span ${quote(moved)} past span ${quote(passed)} in lane ${quote(lane)}${at}.`, "Spans of one lane keep their order. Put one of them in another lane.");
          }
        }
      }
    }
  }
}

function warnShortSpans(model: TimelineModel, sink: IssueSink): void {
  const least = model.axis.end / TIMELINE_LIMITS.shortSpan;
  const warned = new Set<string>();
  for (let step = -1; step < model.scene.steps.length; step++) {
    const lasting = model.lasting(step);
    for (const [id, time] of lasting.spans) {
      if (warned.has(id) || time.end - time.start >= least) continue;
      if (step >= 0 && !lasting.named.includes(id)) continue;
      warned.add(id);
      const index = model.scene.spans.findIndex((span) => span.id === id);
      const path: PathPart[] = step < 0 ? ["spans", index] : ["steps", step, "times", id];
      sink.warn(path, `Span ${quote(id)} is shorter than a hundredth of the axis${step < 0 ? "" : ` at steps[${String(step)}]`} and will be hard to see.`, "Draw a moment this short as an event, or use a smaller unit.");
    }
  }
}

function warnUnchanged(model: TimelineModel, sink: IssueSink): void {
  model.scene.steps.forEach((_step, s) => {
    const before = model.lasting(s - 1);
    const after = model.lasting(s);
    for (const id of after.named) {
      const path: PathPart[] = ["steps", s, "times", id];
      const span = after.spans.get(id);
      const previous = before.spans.get(id);
      if (span && previous && span.start === previous.start && span.end === previous.end) {
        sink.warn(path, `"times.${id}" changes nothing: span ${quote(id)} already runs from ${range(span)} here.`, "Remove the entry, or give the span its new times.");
      }
      const time = after.events.get(id);
      if (time !== undefined && time === before.events.get(id)) {
        sink.warn(path, `"times.${id}" changes nothing: event ${quote(id)} is already at ${shortText(time)} here.`, "Remove the entry, or give the event its new time.");
      }
    }
  });
}

function warnNearMisses(model: TimelineModel, sink: IssueSink): void {
  const near = model.axis.end / TIMELINE_LIMITS.shortSpan;
  model.scene.steps.forEach((step, s) => {
    const previous = model.lasting(s - 1).now;
    const lasting = model.lasting(s);
    const now = lasting.now;
    if (previous === null || now === null || previous === now) return;
    const check = (path: PathPart[], field: string, id: string) => {
      const span = lasting.spans.get(id);
      const event = lasting.events.get(id);
      const value = span ? span.end : event;
      if (value === undefined || value === now || Math.abs(value - now) > near) return;
      sink.warn(path, `${quote(field)} on ${quote(id)} starts at once: its ${span ? "end" : "time"} is ${shortText(value)}, but the now line stops at ${shortText(now)}.`, "Write the same number in both to make the change wait for the line.");
    };
    for (const id of Object.keys(step.set ?? {})) check(["steps", s, "set", id], "set", id);
    for (const id of Object.keys(step.mark ?? {})) check(["steps", s, "mark", id], "mark", id);
    (step.pulse ?? []).forEach((id, i) => check(["steps", s, "pulse", i], "pulse", id));
  });
}

function checkTimes(model: TimelineModel, scene: TimelineScene, sink: IssueSink): void {
  if (!checkDefinitions(scene, sink)) return;
  const before = sink.errors.length;
  checkLanes(model, sink);
  if (model.max <= 0) {
    sink.error([scene.spans.length > 0 ? "spans" : scene.events.length > 0 ? "events" : "lanes"], "Every time in the scene is 0.", "Give at least one span or event a time greater than 0.");
    return;
  }
  if (sink.errors.length > before) return;
  warnShortSpans(model, sink);
  warnUnchanged(model, sink);
  warnNearMisses(model, sink);
}

export function checkTimeline(_input: TimelineSceneInput, scene: TimelineScene, ctx: CheckContext): void {
  const sink = ctx.sink;
  const model = new TimelineModel(scene);
  const before = sink.errors.length;
  checkStructure(model, scene, sink);
  checkClock(scene, sink);
  checkStepFields(model, scene, sink);
  warnLength(sink, ["title"], scene.title, LIMITS.sceneTitle, "The title");
  warnLength(sink, ["summary"], scene.summary, LIMITS.summary, "The summary");
  checkStepCount(sink, scene.steps.length, ctx.inDeck);
  if (sink.errors.length === before) checkTimes(model, scene, sink);
  const machine = new StepMachine(model.index, scene.steps, timelineHooks(model));
  const refs = machine.refs(sink);
  const mark = sink.errors.length;
  scene.steps.forEach((step, index) => refs.checkCommon(index, step));
  for (const issue of sink.errors.slice(mark)) {
    if (issue.message === "A span cannot have the status \"active\".") issue.hint = ACTIVE_HINT;
    const blocked = HIDDEN_LANE.exec(issue.message);
    const group = blocked ? model.groupOf(blocked[2] ?? "") : null;
    if (!blocked || group === null) continue;
    const [, id = "", lane = ""] = blocked;
    issue.message = `${quote(id)} cannot be shown here: its lane ${quote(lane)} is in the group ${quote(group)}, which is hidden at this step.`;
    issue.hint = `Show ${quote(group)} in the same step or earlier, or show ${quote(id)} at a later step. Lanes cannot be shown or hidden themselves.`;
  }
}
