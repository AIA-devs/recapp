import { useRef, useState, type PointerEvent } from "react";
import type { PlayerController } from "../../../src/player/controller.js";
import { pointIndexAt, type Marks } from "../../../src/player/timeline.js";
import { clock, percent } from "../format";

export interface Chapter {
  pointIndex: number;
  number: number;
  title: string;
}

export function Timeline({ player, time, marks, chapters, current }: { player: PlayerController; time: number; marks: Marks; chapters: Chapter[]; current: Chapter | null }) {
  const track = useRef<HTMLDivElement>(null);
  const dragging = useRef<number | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const duration = player.end;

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
  const share = duration > 0 ? time / duration : 0;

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
      {marks.chapters.map((chapter) => {
        const length = Math.max(1, chapter.end - chapter.start);
        const played = Math.min(1, Math.max(0, (time - chapter.start) / length));
        const shown = current?.pointIndex === chapter.pointIndex;
        return (
          <span
            key={chapter.pointIndex}
            className="timeline-segment"
            data-testid="point"
            data-point={chapter.pointIndex}
            data-played={played >= 1 || undefined}
            data-preparing={(player.limit !== null && chapter.start > player.limit) || undefined}
            aria-current={shown ? "step" : undefined}
            style={{ left: percent(chapter.start / duration), width: percent((chapter.end - chapter.start) / duration) }}
          />
        );
      })}
      <span className="timeline-played" style={{ width: percent(share) }} />
      <span className="timeline-head" style={{ left: percent(share) }} />
      {hover !== null && (
        <span className="timeline-hover" style={{ left: percent(hover / duration), transform: `translateX(${-(hover / duration) * 100}%)` }}>
          {clock(hover)}
          {hoveredChapter ? ` · ${hoveredChapter.number}. ${hoveredChapter.title}` : ""}
        </span>
      )}
    </div>
  );
}

export function Position({ time, duration, current }: { time: number; duration: number; current: Chapter | null }) {
  const title = current ? (current.number > 0 ? `${current.number} · ${current.title}` : current.title) : "";
  return (
    <div className="position">
      <span className="position-point" data-testid="timeline-point" title={title}>
        {title}
      </span>
      <span className="time" data-testid="time">
        {clock(time)} / {clock(duration)}
      </span>
    </div>
  );
}
