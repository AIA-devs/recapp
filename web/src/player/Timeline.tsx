import { memo, useRef, useState, type PointerEvent } from "react";
import type { PlayerController } from "../../../src/player/controller.js";
import { pointIndexAt, type Marks } from "../../../src/player/timeline.js";
import { clock, percent } from "../format";

export interface Chapter {
  pointIndex: number;
  number: number;
  title: string;
}

const Rail = memo(function Rail({ marks, duration }: { marks: Marks; duration: number }) {
  return (
    <>
      {marks.chapters.slice(1).map((chapter) => (
        <span key={chapter.pointIndex} className="timeline-gap" data-testid="chapter-mark" style={{ left: percent(chapter.start / duration) }} />
      ))}
      {marks.snapshots.map((mark, index) => (
        <span key={index} className="timeline-mark" data-testid="snapshot-mark" data-failed={mark.failed || undefined} style={{ left: percent(mark.time / duration) }} />
      ))}
    </>
  );
});

export function Timeline({ player, time, marks, chapters }: { player: PlayerController; time: number; marks: Marks; chapters: Chapter[] }) {
  const track = useRef<HTMLDivElement>(null);
  const dragging = useRef<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const { duration } = player.timeline;

  const timeAt = (clientX: number): number => {
    const bounds = track.current?.getBoundingClientRect();
    if (!bounds || bounds.width === 0) return 0;
    return Math.min(1, Math.max(0, (clientX - bounds.left) / bounds.width)) * duration;
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragging.current = event.pointerId;
    player.seek(timeAt(event.clientX));
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragging.current === event.pointerId) player.seek(timeAt(event.clientX));
    if (event.pointerType === "mouse") setHover(timeAt(event.clientX));
  };

  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    if (dragging.current !== event.pointerId) return;
    dragging.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  };

  const hoveredPoint = hover === null ? null : pointIndexAt(player.timeline, hover);
  const hoveredChapter = chapters.find((chapter) => chapter.pointIndex === hoveredPoint);
  const second = Math.floor(time / 1000);

  return (
    <div
      ref={track}
      className="timeline"
      data-testid="timeline"
      role="slider"
      tabIndex={0}
      aria-label="Show timeline"
      aria-valuemin={0}
      aria-valuemax={Math.ceil(duration / 1000)}
      aria-valuenow={second}
      aria-valuetext={`${clock(second * 1000)} of ${clock(duration)}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onPointerLeave={() => setHover(null)}
    >
      <span className="timeline-rail">
        <span className="timeline-fill" style={{ width: percent(time / duration) }} />
      </span>
      <Rail marks={marks} duration={duration} />
      <span className="timeline-head" style={{ left: percent(time / duration) }} />
      {hover !== null && (
        <span className="timeline-hover" style={{ left: percent(hover / duration), transform: `translateX(${-(hover / duration) * 100}%)` }}>
          {clock(hover)}
          {hoveredChapter ? ` · ${hoveredChapter.number}. ${hoveredChapter.title}` : ""}
        </span>
      )}
    </div>
  );
}
