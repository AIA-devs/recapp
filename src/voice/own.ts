import { entries, openedPart, type Entry } from "../ask/scene.js";
import type { SpokenPart } from "../ask/types.js";
import type { Presentation } from "../presentation.js";
import type { Recap } from "../recap.js";
import { BRIDGE_LINES, bridgeKept, bridgeSpoken } from "./bridge.js";
import { stat } from "node:fs/promises";
import { join } from "node:path";
import { recappHome } from "../config.js";
import { CACHE_FOLDER, speechHash, spoken } from "./cache.js";
import { candidateIds, libraryDescribe, type Describe } from "../ask/visual.js";
import type { SceneVisual } from "../presentation.js";
import { guideTextOf, keptGuideLine, pickedLine, spokenLabel, withGuideLine } from "./guide.js";
import { THINKING_LINES } from "./thinking.js";
import { turnTexts } from "../turns.js";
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

function tableIds(data: Entry, steps: readonly unknown[]): string[] {
  const ids: string[] = [];
  const grown = new Map<string, { columns: string[]; rows: string[] }>();
  for (const step of steps) {
    for (const entry of entries((step as Entry | null)?.apply)) {
      if (typeof entry.table !== "string") continue;
      const more = grown.get(entry.table) ?? { columns: [], rows: [] };
      const column = (entry.addColumn as Entry | undefined)?.id;
      const row = (entry.insert as Entry | undefined)?.id;
      if (typeof column === "string") more.columns.push(column);
      if (typeof row === "string") more.rows.push(row);
      grown.set(entry.table, more);
    }
  }
  for (const table of entries(data.tables)) {
    if (typeof table.id !== "string") continue;
    const more = grown.get(table.id) ?? { columns: [], rows: [] };
    const columns = [...entries(table.columns).flatMap((column) => (typeof column.id === "string" ? [column.id] : [])), ...more.columns];
    const rows = [...entries(table.rows).flatMap((row) => (typeof row.id === "string" ? [row.id] : [])), ...more.rows];
    ids.push(table.id, ...columns.map((column) => `${table.id}.${column}`), ...rows.map((row) => `${table.id}#${row}`));
    for (const row of rows) for (const column of columns) ids.push(`${table.id}#${row}.${column}`);
  }
  return ids;
}

export function pickedTexts(visual: SceneVisual, id: string, describe: Describe): string[] {
  const texts = new Set<string>();
  for (let step = -1; step < visual.steps.length; step++) {
    let described;
    try {
      described = describe(visual, id, step);
    } catch {
      return [];
    }
    if (described && described.id === id && described.label.trim() !== "") texts.add(pickedLine(spokenLabel(described.label)));
  }
  return [...texts];
}

function libraryTexts(visual: SceneVisual, describe: Describe): string[] {
  const data = visual.data as Entry;
  const ids = [...new Set([...candidateIds(data), ...(visual.template === "table" ? tableIds(data, visual.steps) : [])])];
  return ids.flatMap((id) => pickedTexts(visual, id, describe));
}

export function guideTexts(presentation: Pick<Presentation, "points"> | null | undefined, describe: Describe | null = null): string[] {
  const texts = new Set<string>();
  for (const point of presentation?.points ?? []) {
    const visual = point.scene?.visual;
    const data = visual?.data;
    if (!visual || typeof data !== "object" || data === null || Array.isArray(data)) continue;
    const found = visual.template === "flow" ? visualTexts(data as Entry) : describe && Array.isArray(visual.steps) ? libraryTexts(visual, describe) : [];
    for (const text of found) texts.add(text);
  }
  for (const point of presentation?.points ?? []) for (const item of point.prepared ?? []) texts.add(item.answer);
  return [...texts];
}

export function ownTexts(recap: Pick<Recap, "presentation">, describe: Describe | null = null): string[] {
  return [...new Set([...THINKING_LINES, ...guideTexts(recap.presentation, describe), ...turnTexts(recap.presentation)])];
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

async function onlyKept(voice: VoiceProvider, texts: string[], home: string): Promise<string[]> {
  const kept: string[] = [];
  for (const text of texts) {
    const found = await stat(join(home, CACHE_FOLDER, `${speechHash(voice, text, OWN_LANGUAGE)}.json`)).then(
      () => true,
      () => false,
    );
    if (found) kept.push(text);
  }
  return kept;
}

export async function recordAllOwnLines(recap: Recap, voice: VoiceProvider, options: { home?: string; signal?: AbortSignal } = {}): Promise<{ made: number; characters: number }> {
  const bridge = await recordBridgeLines(recap, voice, options);
  const texts = ownTexts(recap, await libraryDescribe());
  const wanted = process.env.RECAPP_OWN_LINES === "cached" ? await onlyKept(voice, texts, options.home ?? recappHome()) : texts;
  const own = await recordOwnLines(recap, voice, wanted, options);
  return { made: bridge.made + own.made, characters: bridge.characters + own.characters };
}
