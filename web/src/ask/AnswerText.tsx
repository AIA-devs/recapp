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

export const AnswerText = memo(function AnswerText({ text, duration, onSeek }: { text: string; duration: number; onSeek: (ms: number) => void }) {
  const pieces = useMemo(() => answerPieces(text, duration), [text, duration]);
  return (
    <>
      {pieces.map((piece, index) =>
        piece.kind === "text" ? (
          <span key={index}>{piece.text}</span>
        ) : (
          <MomentLink key={index} time={piece.time} onSeek={onSeek} className="moment-link" testId="moment-link" title={`Go to ${piece.text} in the show`}>
            {piece.text}
          </MomentLink>
        ),
      )}
    </>
  );
});
