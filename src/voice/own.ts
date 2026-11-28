import { entries, openedPart, type Entry } from "../ask/scene.js";
import type { SpokenPart } from "../ask/types.js";
import type { Presentation } from "../presentation.js";
import type { Recap } from "../recap.js";
import { BRIDGE_LINES, bridgeKept, bridgeSpoken } from "./bridge.js";
import { spoken } from "./cache.js";
import { guideTextOf, keptGuideLine, withGuideLine } from "./guide.js";
import { THINKING_LINES } from "./thinking.js";
import type { VoiceProvider } from "./types.js";

export const OWN_LANGUAGE = "en";

function edgeId(edge: Entry): string | null {
  if (typeof edge.from !== "string" || typeof edge.to !== "string") return null;
  return typeof edge.id === "string" ? edge.id : `${edge.from}->${edge.to}`;
}

function visualTexts(data: Entry): string[] {
  const texts: string[] = [];
  const add = (text: string | null) => {
    if (text !== null) texts.push(text);
  };
  const walk = (level: Entry, path: string[]) => {
    if (path.length > 16) return;
    for (const node of entries(level.nodes)) {
      if (typeof node.id !== "string" || node.id === "") continue;
      const inside = [...path, node.id];
      const opened = openedPart(data, inside);
      if (opened) {
        add(guideTextOf(data, { kind: "inside", openPath: inside }));
        walk(opened.inner, inside);
      } else {
        add(guideTextOf(data, { kind: "picked", id: node.id }));
      }
    }
    for (const edge of entries(level.edges)) {
      const id = edgeId(edge);
      if (id) add(guideTextOf(data, { kind: "picked", id }));
    }
    for (const group of entries(level.groups)) if (typeof group.id === "string" && group.id !== "") add(guideTextOf(data, { kind: "picked", id: group.id }));
  };
  walk(data, []);
  return texts;
}

export function guideTexts(presentation: Pick<Presentation, "points"> | null | undefined): string[] {
  const texts = new Set<string>();
  for (const point of presentation?.points ?? []) {
    const data = point.scene?.visual.data;
    if (typeof data === "object" && data !== null && !Array.isArray(data)) for (const text of visualTexts(data as Entry)) texts.add(text);
  }
  return [...texts];
}

export function ownTexts(recap: Pick<Recap, "presentation">): string[] {
  return [...new Set([...THINKING_LINES, ...guideTexts(recap.presentation)])];
}

export function keptOwnLines(recap: Pick<Recap, "narration" | "guide">, texts: readonly string[]): (SpokenPart | null)[] {
  const narration = recap.narration;
  if (!narration || narration.clips.length === 0) return texts.map(() => null);
  const owner = { provider: narration.provider, voiceId: narration.voiceId };
  return texts.map((text) => keptGuideLine(recap.guide, owner, text));
}

export interface RecordedLines {
  lines: SpokenPart[];
  made: number;
  characters: number;
}

export async function recordOwnLines(recap: Recap, voice: VoiceProvider, texts: readonly string[], options: { home?: string; signal?: AbortSignal } = {}): Promise<RecordedLines> {
  const narration = recap.narration;
  if (!narration || narration.clips.length === 0 || voice.name !== narration.provider) return { lines: [], made: 0, characters: 0 };
  const owner = { provider: narration.provider, voiceId: narration.voiceId };
  const kept = keptOwnLines(recap, texts);
  const lines: SpokenPart[] = [];
  let made = 0;
  let characters = 0;
  for (const [index, text] of texts.entries()) {
    const found = kept[index];
    if (found) {
      lines.push(found);
      continue;
    }
    options.signal?.throwIfAborted();
    const speech = await spoken(voice, text, { language: OWN_LANGUAGE, home: options.home, signal: options.signal });
    const line = { file: speech.file, durationMs: speech.durationMs, text, ...(speech.words && speech.words.length > 0 ? { words: speech.words } : {}) };
    recap.guide = withGuideLine(recap.guide, owner, line);
    if (!speech.cached) characters += text.length;
    made++;
    lines.push(line);
  }
  return { lines, made, characters };
}

export async function recordBridgeLines(recap: Recap, voice: VoiceProvider, options: { home?: string; signal?: AbortSignal } = {}): Promise<RecordedLines> {
  const narration = recap.narration;
  if (!narration || !bridgeSpoken(recap) || voice.name !== narration.provider) return { lines: [], made: 0, characters: 0 };
  const kept = bridgeKept(recap);
  if (kept) return { lines: kept.lines, made: 0, characters: 0 };
  const lines: SpokenPart[] = [];
  let characters = 0;
  for (const text of BRIDGE_LINES) {
    options.signal?.throwIfAborted();
    const speech = await spoken(voice, text, { language: OWN_LANGUAGE, home: options.home, signal: options.signal });
    if (!speech.cached) characters += text.length;
    lines.push({ file: speech.file, durationMs: speech.durationMs, text, ...(speech.words && speech.words.length > 0 ? { words: speech.words } : {}) });
  }
  recap.bridge = { provider: voice.name, voiceId: narration.voiceId, lines };
  return { lines, made: lines.length, characters };
}

export async function recordAllOwnLines(recap: Recap, voice: VoiceProvider, options: { home?: string; signal?: AbortSignal } = {}): Promise<{ made: number; characters: number }> {
  const bridge = await recordBridgeLines(recap, voice, options);
  const own = await recordOwnLines(recap, voice, ownTexts(recap), options);
  return { made: bridge.made + own.made, characters: bridge.characters + own.characters };
}
