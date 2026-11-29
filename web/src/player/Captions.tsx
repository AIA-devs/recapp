import { memo, useLayoutEffect, useRef } from "react";

export interface CaptionLine {
  text: string;
  acting: boolean;
  words?: string[];
  asked?: boolean;
}

export interface SpokenLine {
  kind: "hearing" | "said" | "answer" | "note" | "asked";
  text: string;
  who?: string;
  words?: string[];
  spokenWords?: number | null;
}

function Words({ text, words, spoken }: { text: string; words: string[] | undefined; spoken: number | null | undefined }) {
  if (!words || words.length === 0 || spoken === null || spoken === undefined) return <>{text}</>;
  return (
    <>
      {words.map((word, index) => (
        <span key={index} className="caption-word" data-pending={index >= spoken || undefined}>
          {index > 0 ? " " : ""}
          {word}
        </span>
      ))}
    </>
  );
}

function follow(box: HTMLDivElement): void {
  if (box.scrollHeight <= box.clientHeight) {
    box.scrollTop = 0;
    return;
  }
  const words = box.querySelectorAll<HTMLElement>(".caption-word:not([data-pending])");
  const last = words[words.length - 1];
  if (!last) {
    box.scrollTop = box.querySelector(".caption-word") ? 0 : box.scrollHeight;
    return;
  }
  const bottom = last.offsetTop + last.offsetHeight;
  if (bottom > box.scrollTop + box.clientHeight) box.scrollTop = bottom - box.clientHeight;
  else if (last.offsetTop < box.scrollTop) box.scrollTop = last.offsetTop;
}

export const Captions = memo(function Captions({
  lines,
  current,
  spokenWords = null,
  spoken = null,
}: {
  lines: CaptionLine[];
  current: number;
  spokenWords?: number | null;
  spoken?: SpokenLine | null;
}) {
  const box = useRef<HTMLDivElement>(null);
  const line = spoken === null ? lines[current] : undefined;

  useLayoutEffect(() => {
    if (box.current) follow(box.current);
  }, [current, spokenWords, spoken?.kind, spoken?.text, spoken?.spokenWords]);

  return (
    <div className="captions" ref={box} data-spoken={spoken?.kind}>
      {spoken !== null ? (
        <p className="caption caption-spoken" data-current data-kind={spoken.kind} data-staged={spoken.who !== undefined || undefined} data-testid="voice-text" aria-live="polite">
          {(spoken.kind === "said" || spoken.kind === "hearing") && <span className="caption-who">{spoken.who ?? "You"}</span>}
          {spoken.kind === "asked" && <span className="caption-who">People ask</span>}
          <span className="caption-words">{spoken.kind === "hearing" ? "…" : <Words text={spoken.text} words={spoken.words} spoken={spoken.spokenWords} />}</span>
        </p>
      ) : (
        line && (
          <p className="caption" data-current data-acting={line.acting || undefined} data-asked={line.asked || undefined} data-testid="caption" data-words={spokenWords !== null && line.words ? spokenWords : undefined}>
            {line.asked && <span className="caption-who">People ask</span>}
            <Words text={line.text} words={line.words} spoken={spokenWords} />
          </p>
        )
      )}
    </div>
  );
});
