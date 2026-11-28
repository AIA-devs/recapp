import type { SequenceSceneInput } from "./schema.js";
import type { SequenceMessage, SequenceParticipant, SequenceScene, SequenceStep } from "./types.js";

function strip<T extends object>(value: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) if (entry !== undefined) out[key] = entry;
  return out as T;
}

export function normaliseSequence(scene: SequenceSceneInput): SequenceScene {
  const out: SequenceScene = {
    version: 1,
    template: "sequence",
    title: scene.title,
    participants: scene.participants.map((participant) => strip({ ...participant }) as SequenceParticipant),
    messages: scene.messages.map((message) => strip({ ...message, style: message.style ?? "sync" }) as SequenceMessage),
    steps: scene.steps.map((step) => strip({ ...step }) as SequenceStep),
  };
  if (scene.id !== undefined) out.id = scene.id;
  if (scene.summary !== undefined) out.summary = scene.summary;
  return out;
}
