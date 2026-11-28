export interface WordTiming {
  text: string;
  startMs: number;
  endMs: number;
}

export interface TimedToken {
  text: string;
  at: number;
}

export function tokensOf(text: string): string[] {
  return text.split(/\s+/u).filter((token) => token !== "");
}

function starts(tokens: readonly string[]): number[] {
  const offsets: number[] = [];
  let used = 0;
  for (const token of tokens) {
    offsets.push(used);
    used += token.length + 1;
  }
  return offsets.map((offset) => (used <= 1 ? 0 : offset / (used - 1)));
}

const LOOKAHEAD = 4;

function plain(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

export function timeTokens(caption: string, words: readonly WordTiming[], offset = 0): TimedToken[] {
  const tokens = tokensOf(caption);
  if (words.length === 0) return tokens.map((text) => ({ text, at: offset }));
  const tokenShares = starts(tokens);
  const wordShares = starts(words.map((word) => word.text));
  const said = words.map((word) => plain(word.text));
  const last = words.length - 1;
  let next = 0;
  return tokens.map((text, tokenIndex) => {
    const wanted = plain(text);
    if (wanted !== "") {
      for (let index = next; index < Math.min(words.length, next + LOOKAHEAD); index++) {
        const word = said[index] ?? "";
        if (word === "" || !(wanted.startsWith(word) || word.startsWith(wanted))) continue;
        let joined = word;
        let end = index + 1;
        while (end < words.length && joined.length < wanted.length && wanted.startsWith(joined + (said[end] ?? ""))) joined += said[end++] ?? "";
        next = end;
        return { text, at: offset + (words[index]?.startMs ?? 0) };
      }
    }
    const share = tokenShares[tokenIndex] ?? 0;
    let index = Math.min(next, last);
    while (index < last && (wordShares[index + 1] ?? 1) <= share + 1e-9) index++;
    if (wanted !== "") next = Math.max(next, index + 1);
    return { text, at: offset + (words[index]?.startMs ?? 0) };
  });
}

export function spokenCount(tokens: readonly TimedToken[], time: number): number {
  let count = 0;
  for (const token of tokens) {
    if (token.at > time) break;
    count++;
  }
  return count;
}

export function wordsSpoken(caption: string, words: readonly WordTiming[], elapsedMs: number): number {
  return spokenCount(timeTokens(caption, words), elapsedMs);
}
