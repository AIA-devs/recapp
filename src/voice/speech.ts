import { answerPieces } from "../conversation/moments.js";

export const MAX_SPOKEN_CHARS = 1500;
export const MIN_PART_CHARS = 24;
export const MAX_PART_CHARS = 400;

const FENCE = "```";
const BOUNDARY = /([.!?…。！？]+["'”’»)\]]*)(?=\s)|\n+/g;
const ABBREVIATION = /(?:^|[\s(])(?:e\.g|i\.e|vs|mr|mrs|ms|dr|no|т\.\s?е|т\.\s?к|т\.\s?д|др|см|[a-zа-я])\.$/iu;
const BEFORE_MOMENT = /(?:(?<![\p{L}\p{N}])(?:at|around|near|from|to|until|в|на|около|с|до)\s+|@\s*)$/iu;
const SPOKEN = /[\p{L}\p{N}]/u;

function withoutMoments(text: string, duration: number): string {
  let kept = "";
  for (const piece of answerPieces(text, duration)) {
    if (piece.kind === "text") kept += piece.text;
    else kept = kept.replace(BEFORE_MOMENT, "");
  }
  return kept;
}

export function speakable(text: string, duration = 0): string {
  let said = text.replace(/```[\s\S]*?(?:```|$)/g, " ");
  said = said.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1");
  said = said.replace(/<\/?[a-z][^>\n]*>/gi, " ");
  said = said.replace(/(?:[a-z][a-z0-9+.-]*:\/\/|www\.)\S*[^\s.,;:!?)\]]/gi, " ");
  said = withoutMoments(said, duration);
  said = said.replace(/^\s{0,3}(?:#{1,6}\s+|>\s?|[-*+]\s+|\d{1,3}[.)]\s+)/gm, "");
  said = said.replace(/^\s*(?:[-*_]\s*){3,}$/gm, " ");
  said = said.replace(/^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*:?-{0,}:?\s*$/gm, " ");
  said = said.replace(/(\*\*|__|~~)/g, "");
  said = said.replace(/(^|[^\p{L}\p{N}])[*_](?=\S)/gu, "$1").replace(/(?<=\S)[*_](?=$|[^\p{L}\p{N}])/gu, "");
  said = said.replace(/`/g, "").replace(/\|/g, " ");
  said = said.replace(/\(\s*\)|\[\s*\]/g, " ");
  said = said.replace(/\s+/g, " ").replace(/\s+([.,;:!?…])/g, "$1");
  return said.trim();
}

function fits(text: string, room: number): string {
  if (text.length <= room) return text;
  const cut = text.slice(0, room);
  const space = cut.lastIndexOf(" ");
  return (space > room / 2 ? cut.slice(0, space) : cut).trim();
}

export interface SpeechCutterOptions {
  limit?: number;
  duration?: number;
}

export class SpeechCutter {
  private pending = "";
  private spent = 0;
  private full = false;
  private readonly limit: number;
  private readonly duration: number;

  constructor(options: SpeechCutterOptions = {}) {
    this.limit = options.limit ?? MAX_SPOKEN_CHARS;
    this.duration = options.duration ?? 0;
  }

  get characters(): number {
    return this.spent;
  }

  get exhausted(): boolean {
    return this.full;
  }

  push(delta: string): string[] {
    if (this.full) return [];
    this.pending += delta;
    return this.cut(false);
  }

  end(): string[] {
    if (this.full) return [];
    return this.cut(true);
  }

  private cut(last: boolean): string[] {
    const parts: string[] = [];
    this.dropCode(last);
    const open = this.pending.indexOf(FENCE);
    const head = open === -1 ? this.pending : this.pending.slice(0, open);
    const tail = open === -1 ? "" : this.pending.slice(open);
    let from = 0;
    if (open !== -1 || last) {
      this.sentences(head, true, parts);
      from = head.length;
    } else {
      from = this.sentences(head, false, parts);
    }
    this.pending = head.slice(from) + tail;
    return parts;
  }

  private dropCode(last: boolean): void {
    this.pending = this.pending.replace(/```[\s\S]*?```/g, "\n");
    if (!last) return;
    const open = this.pending.indexOf(FENCE);
    if (open !== -1) this.pending = this.pending.slice(0, open);
  }

  private sentences(text: string, whole: boolean, parts: string[]): number {
    let start = 0;
    BOUNDARY.lastIndex = 0;
    let match = BOUNDARY.exec(text);
    while (match) {
      const end = match.index + match[0].length;
      const candidate = text.slice(start, end);
      const closed = match[1] === undefined || !ABBREVIATION.test(candidate.trimEnd());
      if (closed && speakable(candidate, this.duration).length >= MIN_PART_CHARS) {
        this.say(candidate, parts);
        start = end;
      }
      match = BOUNDARY.exec(text);
    }
    let rest = text.slice(start);
    while (!whole && speakable(rest, this.duration).length > MAX_PART_CHARS) {
      const space = rest.lastIndexOf(" ", MAX_PART_CHARS);
      if (space <= 0) break;
      this.say(rest.slice(0, space), parts);
      start += space;
      rest = text.slice(start);
    }
    if (whole) {
      this.say(rest, parts);
      return text.length;
    }
    return start;
  }

  private say(raw: string, parts: string[]): void {
    if (this.full) return;
    const text = speakable(raw, this.duration);
    if (!SPOKEN.test(text)) return;
    const room = this.limit - this.spent;
    const part = fits(text, room);
    if (part.length < text.length) this.full = true;
    if (!SPOKEN.test(part)) return;
    this.spent += part.length;
    if (this.spent >= this.limit) this.full = true;
    parts.push(part);
  }
}
