import { ACT_ON_PAGE } from "../../ask/page.js";
import type { Question, SpokenPart } from "../../ask/types.js";
import type { Timeline } from "../../presentation.js";
import { PART_ENDED, type StagedQuestion, type StagedStep } from "../../staged.js";
import { PageTools, type LiveFrame } from "./page.js";
import type { ChangeCall } from "./protocol.js";
import type { Sent } from "./stream.js";

export interface StagedScript {
  question: StagedQuestion;
  lines: ReadonlyMap<string, SpokenPart>;
}

export interface StagedContext {
  publish(sent: Sent): void;
  publishQuestion(): void;
  frame(): LiveFrame | null;
  product: string;
  timeline: Timeline | null;
  onChange(call: ChangeCall): void;
  progress(status: "sent" | "working" | "done", result: string): void;
  silenced(): boolean;
  stopped(): boolean;
}

const STAGED_GAP_MS = 250;
const STAGED_THINK_MS = 1600;
const STAGED_POINT_MS = 900;
const STAGED_ACTIVITY_MS = 350;

const STAGED_LAG_MS = 6000;

function spokenOut(id: string, file: string, limitMs: number): Promise<void> {
  const target = globalThis as unknown as { addEventListener?: (type: string, listener: (event: Event) => void) => void; removeEventListener?: (type: string, listener: (event: Event) => void) => void };
  if (!target.addEventListener || !target.removeEventListener) return pause(limitMs);
  return new Promise((resolve) => {
    const finish = () => {
      clearTimeout(timer);
      target.removeEventListener?.(PART_ENDED, listen);
      resolve();
    };
    const listen = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string; file?: string }>).detail;
      if (detail?.id === id && detail.file === file) finish();
    };
    const timer = setTimeout(finish, limitMs);
    target.addEventListener?.(PART_ENDED, listen);
  });
}

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function playStaged(question: Question, script: StagedScript, context: StagedContext): Promise<string | null> {
  const { id } = question;
  let calls = 0;
  const activity = async (kind: "page" | "visual" | "change") => {
    context.publish({ event: "activity", data: { id, kind } });
    await pause(STAGED_ACTIVITY_MS);
  };
  const run = async (step: StagedStep): Promise<void> => {
    switch (step.kind) {
      case "say": {
        const delta = `${question.answer === "" ? "" : " "}${step.text}`;
        question.answer += delta;
        context.publish({ event: "answer", data: { id, delta } });
        const line = script.lines.get(step.text);
        if (!line || !question.speech || context.silenced()) return pause(STAGED_GAP_MS + step.text.length * 55);
        const index = question.speech.length;
        question.speech.push(line);
        const heard = spokenOut(id, line.file, line.durationMs + STAGED_LAG_MS);
        context.publish({ event: "speech", data: { id, index, ...line } });
        await heard;
        return pause(STAGED_GAP_MS);
      }
      case "do": {
        await activity("page");
        const tools = new PageTools(context.frame(), context.product, (text) => {
          question.actions.push({ text, snapshotFile: null });
          context.publishQuestion();
        });
        calls++;
        await tools.call({ id: `staged-${calls}`, name: ACT_ON_PAGE, input: { action: step.action, find: step.find, role: step.role, query: step.query, value: step.value, text: step.text } });
        return pause(STAGED_GAP_MS);
      }
      case "point": {
        await activity("visual");
        const timeline = context.timeline;
        const first = timeline?.segments.find((segment) => segment.pointIndex === step.pointIndex);
        const time = first ? Math.min(first.end - 1, first.start + 50) : null;
        context.publish({ event: "visual", data: { id, call: calls++, pointIndex: step.pointIndex, ids: step.ids, text: step.text, time, ...(step.within ? { within: step.within } : {}), ...(step.pick ? { pick: true } : {}) } });
        return pause(STAGED_POINT_MS);
      }
      case "change":
        await activity("change");
        context.onChange({ kind: "record", request: step.request, understood: step.understood });
        return pause(STAGED_GAP_MS);
      case "panel":
        context.publish({ event: "staged", data: { id, panel: step.tab } });
        return pause(STAGED_GAP_MS);
      case "apply":
        context.publish({ event: "staged", data: { id, look: step.look } });
        return pause(STAGED_GAP_MS);
      case "progress":
        context.progress(step.status, step.result);
        return pause(STAGED_GAP_MS);
      case "wait":
        return pause(step.ms);
    }
  };
  await pause(STAGED_THINK_MS);
  for (const step of script.question.answer) {
    if (context.stopped()) break;
    await run(step);
  }
  return null;
}
