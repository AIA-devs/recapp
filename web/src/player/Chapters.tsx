import { memo, useEffect, useRef } from "react";
import type { PlayerController } from "../../../src/player/controller.js";
import { keepFocus } from "./focus";

export interface Chapter {
  pointIndex: number;
  number: number;
  title: string;
}

export const Chapters = memo(function Chapters({ chapters, current, player }: { chapters: Chapter[]; current: number; player: PlayerController }) {
  const row = useRef<HTMLElement>(null);
  const position = chapters.findIndex((chapter) => chapter.pointIndex === current);

  useEffect(() => {
    const nav = row.current;
    const button = nav?.children[position];
    if (!nav || !(button instanceof HTMLElement)) return;
    const left = button.offsetLeft;
    const right = left + button.offsetWidth;
    if (left < nav.scrollLeft) nav.scrollTo({ left, behavior: "smooth" });
    else if (right > nav.scrollLeft + nav.clientWidth) nav.scrollTo({ left: right - nav.clientWidth, behavior: "smooth" });
  }, [position]);

  return (
    <nav className="chapters" aria-label="Points" ref={row}>
      {chapters.map((chapter) => (
        <button
          key={chapter.pointIndex}
          type="button"
          className="chapter"
          data-testid="chapter"
          data-point={chapter.pointIndex}
          aria-current={chapter.pointIndex === current ? "step" : undefined}
          title={chapter.title}
          onMouseDown={keepFocus}
          onClick={() => player.playPoint(chapter.pointIndex)}
        >
          <span className="chapter-number">{chapter.number}</span>
          <span className="chapter-title">{chapter.title}</span>
        </button>
      ))}
    </nav>
  );
});
