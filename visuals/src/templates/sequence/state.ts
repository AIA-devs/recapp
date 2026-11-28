import type { StepState } from "../../core/fold.js";
import type { TemplateHooks } from "../../core/machine.js";
import { TIMING, type ActionSeed } from "../../core/timeline.js";
import { quote, quoteList } from "../../core/words.js";
import type { SequenceModel } from "./model.js";
import type { SequenceStep } from "./types.js";

export interface SequenceLasting {
  at: string;
  reached: number;
}

export type SequenceMoment = null;

export type SequenceState = StepState<SequenceLasting, SequenceMoment>;

export function cursorAt(model: SequenceModel, at: string): SequenceLasting {
  return { at, reached: model.reach(at) };
}

export function passed(model: SequenceModel, prev: SequenceLasting, cur: SequenceLasting): string[] {
  return model.messages.filter((id) => {
    const row = model.rowOf(id);
    return row >= prev.reached && row < cur.reached;
  });
}

function messageHint(model: SequenceModel, id: string): string | undefined {
  const message = model.get(id);
  if (!message?.ends || !model.isMessage(id)) return undefined;
  const hidden = new Map(model.participants.map((p) => [p, model.get(p)?.hidden ?? false]));
  let reached = 0;
  let cursorReaches = false;
  const blocked = new Set<string>();
  for (const step of model.scene.steps) {
    if (step.at !== undefined) reached = model.reach(step.at);
    for (const shown of step.show ?? []) if (hidden.has(shown)) hidden.set(shown, false);
    for (const gone of step.hide ?? []) if (hidden.has(gone)) hidden.set(gone, true);
    if (model.rowOf(id) >= reached) continue;
    cursorReaches = true;
    for (const end of new Set(message.ends)) if (hidden.get(end)) blocked.add(end);
  }
  const show = blocked.size > 0 ? `show the ${blocked.size === 1 ? "participant" : "participants"} ${quoteList([...blocked])} with "show"` : "";
  if (cursorReaches) return show || undefined;
  const cursor = `move the cursor to it with "at": ${quote(id)}`;
  const ends = [...new Set(message.ends)].filter((end) => model.get(end)?.hidden === true);
  return ends.length > 0 ? `${cursor} and show ${quoteList(ends)} with "show"` : cursor;
}

export function sequenceHooks(model: SequenceModel): TemplateHooks<SequenceStep, SequenceLasting, SequenceMoment> {
  return {
    initial: () => cursorAt(model, "start"),
    lasting: (previous, step) => (step.at === undefined ? previous : cursorAt(model, step.at)),
    moment: () => null,
    gate: (id, lasting) => !model.isMessage(id) || model.rowOf(id) < lasting.reached,
    gateReason: (id, state) => {
      if (!model.isMessage(id) || model.rowOf(id) < state.lasting.reached) return undefined;
      return `the cursor "at" has not reached it (it is at ${quote(state.lasting.at)})`;
    },
    gateHint: (id) => messageHint(model, id),
    nameable: (id, field) => {
      if ((field !== "show" && field !== "hide") || !model.isMessage(id)) return undefined;
      return {
        message: `${quote(id)} is a message, which ${quote(field)} does not take.`,
        hint:
          field === "show"
            ? `Messages are drawn by the cursor: use "at": ${quote(id)} to draw the exchange up to and including it.`
            : `Messages are drawn by the cursor: move "at" back to an earlier message, or to "start", to take it out of the picture.`,
      };
    },
    seeds: (context, step): ActionSeed[] => {
      const { prev, cur } = context;
      return passed(model, prev.lasting, cur.lasting)
        .filter((id) => cur.drawn.has(id))
        .map((id) => ({
          id: `message:${id}`,
          kind: "message",
          targets: [id],
          stepOrder: step.at === id ? 0 : Infinity,
          sceneOrder: model.index.order(id),
          timing: { at: "message", duration: TIMING.message, arrives: id },
        }));
    },
  };
}
