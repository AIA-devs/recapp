import { memo } from "react";

export interface CaptionLine {
  text: string;
  acting: boolean;
}

export const Captions = memo(function Captions({ lines, current }: { lines: CaptionLine[]; current: number }) {
  return (
    <div className="captions">
      {lines.map((line, index) => {
        const shown = index === current;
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
