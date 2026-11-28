import { memo } from "react";

export interface CaptionLine {
  text: string;
  acting: boolean;
  words?: string[];
}

export interface SpokenLine {
  kind: "hearing" | "said" | "answer" | "note";
  text: string;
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
  return (
    <div className="captions" data-spoken={spoken?.kind}>
      {spoken !== null && (
        <p className="caption caption-spoken" data-current data-kind={spoken.kind} data-testid="voice-text" aria-live="polite">
          {(spoken.kind === "said" || spoken.kind === "hearing") && <span className="caption-who">You</span>}
          <span className="caption-words">{spoken.kind === "hearing" ? "…" : <Words text={spoken.text} words={spoken.words} spoken={spoken.spokenWords} />}</span>
        </p>
      )}
      {lines.map((line, index) => {
        const shown = spoken === null && index === current;
        return (
          <p
            key={index}
            className="caption"
            data-current={shown || undefined}
            data-acting={line.acting || undefined}
            data-testid={shown ? "caption" : undefined}
            data-words={shown && spokenWords !== null && line.words ? spokenWords : undefined}
            aria-hidden={shown ? undefined : true}
          >
            {shown ? <Words text={line.text} words={line.words} spoken={spokenWords} /> : line.text}
          </p>
        );
      })}
    </div>
  );
});
