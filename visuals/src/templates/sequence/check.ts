import { checkObjectFields, checkStepCount, countLimit, warnLength } from "../../core/check-common.js";
import { formatPath, type IssueSink, type PathPart } from "../../core/issues.js";
import { LIMITS } from "../../core/limits.js";
import { StepMachine } from "../../core/machine.js";
import type { RefChecker } from "../../core/refs.js";
import type { CheckContext } from "../../core/template.js";
import { article, didYouMean, quote, quoteList } from "../../core/words.js";
import { SequenceModel } from "./model.js";
import { CURSOR_ENDS, SEQUENCE_LIMITS } from "./schema.js";
import { sequenceHooks, type SequenceLasting, type SequenceMoment, type SequenceState } from "./state.js";
import type { SequenceScene } from "./types.js";

const MESSAGE_HIDDEN = {
  message: "A message cannot be hidden.",
  hint: "Remove \"hidden\". Messages are drawn by the cursor \"at\" of the steps: until a step moves \"at\" to this message or past it, the message is not drawn.",
} as const;

export function checkHiddenMessages(input: unknown, sink: IssueSink): unknown {
  if (typeof input !== "object" || input === null || Array.isArray(input)) return input;
  const messages = (input as Record<string, unknown>)["messages"];
  if (!Array.isArray(messages)) return input;
  let found = false;
  const cleaned = messages.map((message: unknown, index) => {
    if (typeof message !== "object" || message === null || Array.isArray(message) || !Object.prototype.hasOwnProperty.call(message, "hidden")) return message;
    found = true;
    sink.error(["messages", index, "hidden"], MESSAGE_HIDDEN.message, MESSAGE_HIDDEN.hint);
    const { hidden: _hidden, ...rest } = message as Record<string, unknown>;
    return rest;
  });
  return found ? { ...(input as Record<string, unknown>), messages: cleaned } : input;
}

function checkStructure(model: SequenceModel, scene: SequenceScene, sink: IssueSink): void {
  for (const duplicate of model.index.duplicates) {
    sink.error([...duplicate.path, "id"], `The id ${quote(duplicate.id)} is already used at ${formatPath(duplicate.first)}.`, "Ids are unique in the whole scene: participants and messages share them. Rename one of the two objects.");
  }
  countLimit(sink, ["participants"], scene.participants.length, SEQUENCE_LIMITS.participants, "participants in a sequence", "Leave out parties the story does not need, or split the exchange into several sequences.");
  countLimit(sink, ["messages"], scene.messages.length, SEQUENCE_LIMITS.messages, "messages in a sequence", "Leave out calls the story does not talk about, merge a call and its trivial answer, or split the exchange into several sequences.");
  if (scene.participants.length === 1) {
    sink.warn(["participants"], "A sequence with one participant shows no exchange between parties; two to six read best.", "Add the parties it calls or answers, or show the work of one party with another template.");
  }
  const participants = scene.participants.map((participant) => participant.id);
  scene.participants.forEach((participant, index) => checkObjectFields(sink, ["participants", index], participant));
  scene.messages.forEach((message, index) => {
    const path: PathPart[] = ["messages", index];
    checkObjectFields(sink, path, message);
    if ((CURSOR_ENDS as readonly string[]).includes(message.id)) {
      sink.error([...path, "id"], `A message cannot have the id ${quote(message.id)}: "at": ${quote(message.id)} is the cursor ${message.id === "start" ? "before the first message" : "after the last message"}.`, `Rename the message, for example ${quote(`${message.id}-call`)}.`);
    }
    for (const end of ["from", "to"] as const) {
      const id = message[end];
      const target = model.get(id);
      if (!target) {
        sink.error([...path, end], `No participant with id ${quote(id)}.`, didYouMean(id, participants) ?? `Participants: ${quoteList(participants)}.`);
      } else if (target.type !== "participant") {
        sink.error([...path, end], `${quote(id)} is ${article(target.type)}, not a participant.`, `"from" and "to" name participants: ${quoteList(participants)}.`);
      }
    }
  });
}

class SequenceStepChecks {
  constructor(
    private readonly model: SequenceModel,
    private readonly refs: RefChecker<SequenceLasting, SequenceMoment>,
  ) {}

  check(index: number): void {
    const step = this.model.scene.steps[index];
    if (!step) return;
    this.refs.checkCommon(index, step);
    if (step.at !== undefined) this.checkCursor(["steps", index, "at"], step.at);
  }

  private checkCursor(path: PathPart[], at: string): void {
    if ((CURSOR_ENDS as readonly string[]).includes(at)) return;
    const sink = this.refs.sink;
    const messages = this.model.messages;
    const target = this.model.get(at);
    const takes = messages.length > 0 ? `"at" takes "start", "end" or a message id: ${quoteList(messages)}.` : "This scene has no messages, so \"at\" takes only \"start\" and \"end\".";
    if (!target) {
      const suggestion = didYouMean(at, [...CURSOR_ENDS, ...messages]);
      sink.error(path, `No message with id ${quote(at)}.`, suggestion ? `${suggestion} ${takes}` : takes);
      return;
    }
    if (target.type !== "message") {
      const own = messages.filter((id) => this.model.get(id)?.ends?.includes(at));
      sink.error(path, `${quote(at)} is ${article(target.type)}; "at" names a message, "start" or "end".`, own.length > 0 ? `Messages of ${quote(at)}: ${quoteList(own)}. Use one of them, "start" or "end".` : takes);
    }
  }
}

export interface SequenceChecked {
  model: SequenceModel;
  states: readonly SequenceState[];
}

export function checkSequence(scene: SequenceScene, ctx: CheckContext): SequenceChecked {
  const sink = ctx.sink;
  const model = new SequenceModel(scene);
  checkStructure(model, scene, sink);
  warnLength(sink, ["title"], scene.title, LIMITS.sceneTitle, "The title");
  warnLength(sink, ["summary"], scene.summary, LIMITS.summary, "The summary");
  checkStepCount(sink, scene.steps.length, ctx.inDeck);
  const machine = new StepMachine(model.index, scene.steps, sequenceHooks(model));
  const checker = new SequenceStepChecks(model, machine.refs(sink));
  scene.steps.forEach((_, index) => checker.check(index));
  return { model, states: machine.states };
}
