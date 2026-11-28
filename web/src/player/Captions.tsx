import { memo } from "react";

export interface CaptionLine {
  text: string;
  acting: boolean;
}

export interface SpokenLine {
  kind: "hearing" | "said" | "answer" | "note";
  text: string;
}

export const Captions = memo(function Captions({ lines, current, spoken = null }: { lines: CaptionLine[]; current: number; spoken?: SpokenLine | null }) {
  return (
    <div className="captions" data-spoken={spoken?.kind}>
      {spoken !== null && (
        <p className="caption caption-spoken" data-current data-kind={spoken.kind} data-testid="voice-text" aria-live="polite">
          {(spoken.kind === "said" || spoken.kind === "hearing") && <span className="caption-who">You</span>}
          <span className="caption-words">{spoken.kind === "hearing" ? "…" : spoken.text}</span>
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
            aria-hidden={shown ? undefined : true}
          >
            {line.text}
          </p>
        );
      })}
    </div>
  );
});
