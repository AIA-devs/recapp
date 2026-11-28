const OPENINGS: readonly RegExp[] = [
  /^Delegated task node:delegated-task:[\w%.:-]+ \([^\n]*\) \[[\w -]+\]:\n/,
  /^Update on pull request #\d+ \(\S+\), which T3 Code is watching for you:/,
  /^Context handoff \([\w-]+\):\s*Provider context handoff\./,
  /^RECAPP is preparing a recap of this thread/,
  /^Now prepare the show\./,
  /^A step of the show did not work in the real browser\./,
  /^RECAPP checked your answer against the schema/,
  /^The person (is )?watching the recap of this thread/,
];

export function isAutomatic(text: string): boolean {
  const start = text.trimStart();
  return OPENINGS.some((opening) => opening.test(start));
}

export interface PersonFilter<T extends { index: number }> {
  kept: T[];
  dropped: number[];
  ignored: boolean;
}

export function fromPerson<T extends { index: number }>(requests: T[], notByPerson: readonly number[]): PersonFilter<T> {
  const listed = new Set(notByPerson.filter((index) => requests.some((request) => request.index === index)));
  const kept = requests.filter((request) => !listed.has(request.index));
  if (kept.length === 0) return { kept: requests, dropped: [], ignored: listed.size > 0 };
  return { kept, dropped: [...listed].sort((a, b) => a - b), ignored: false };
}
