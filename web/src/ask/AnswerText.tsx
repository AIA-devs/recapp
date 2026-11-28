import { memo, useMemo, type MouseEvent, type ReactNode } from "react";
import { answerPieces } from "../../../src/conversation/moments.js";
import { queryWithTime } from "../../../src/player/timeline.js";

export function momentHref(ms: number): string {
  return `${window.location.pathname}${queryWithTime(window.location.search, ms)}`;
}

export function MomentLink({ time, onSeek, className, testId, title, children }: { time: number; onSeek: (ms: number) => void; className: string; testId: string; title: string; children: ReactNode }) {
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onSeek(time);
  };
  return (
    <a className={className} href={momentHref(time)} data-testid={testId} data-time={time} title={title} onClick={onClick}>
      {children}
    </a>
  );
}

export const AnswerMoments = memo(function AnswerMoments({ text, duration, onSeek }: { text: string; duration: number; onSeek: (ms: number) => void }) {
  const moments = useMemo(() => {
    const seen = new Set<number>();
    const found: { time: number; text: string }[] = [];
    for (const piece of answerPieces(text, duration)) {
      if (piece.kind !== "moment" || seen.has(piece.time)) continue;
      seen.add(piece.time);
      found.push({ time: piece.time, text: piece.text });
    }
    return found;
  }, [text, duration]);
  if (moments.length === 0) return null;
  return (
    <div className="ask-moments" data-testid="answer-moments">
      {moments.map((moment) => (
        <MomentLink key={moment.time} time={moment.time} onSeek={onSeek} className="time-link" testId="moment-link" title={`Go to ${moment.text} in the show`}>
          {moment.text}
        </MomentLink>
      ))}
    </div>
  );
});
