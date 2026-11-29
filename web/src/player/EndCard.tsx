import type { ReactNode } from "react";
import type { Brief, ItemStatus } from "../../../src/recap.js";
import { clock } from "../format";
import { Icon } from "../Icon";
import { Sphere } from "../Sphere";
import { keepFocus } from "./focus";

const COUNTED: { status: ItemStatus; one: string; many: string }[] = [
  { status: "done", one: "1 requirement done", many: "requirements done" },
  { status: "done_differently", one: "1 done differently", many: "done differently" },
  { status: "partly_done", one: "1 partly done", many: "partly done" },
  { status: "not_done", one: "1 not done", many: "not done" },
  { status: "not_verified", one: "1 not checked", many: "not checked" },
];

export function endSummary(points: number, brief: Brief | null): string {
  const parts = [points === 1 ? "1 point" : `${points} points`];
  const items = brief?.items ?? [];
  const counted = COUNTED.flatMap(({ status, one, many }) => {
    const count = items.filter((item) => item.status === status).length;
    return count === 0 ? [] : [count === 1 ? one : `${count} ${many}`];
  });
  if (counted.length > 0) parts.push(counted.join(", "));
  return parts.join(" · ");
}

export function EndCard({ duration, points, brief, onReplay, onAsk, children }: { duration: number; points: number; brief: Brief | null; onReplay: () => void; onAsk: () => void; children?: ReactNode }) {
  return (
    <div className="end-card" data-testid="end-card" role="status">
      <Sphere size={96} span={92} pitch={6} dot={2.5} mood="idle" />
      <p className="end-title">The show has ended · {clock(duration)}</p>
      <p className="end-summary">{endSummary(points, brief)}</p>
      <div className="end-actions">
        <button type="button" className="button button-primary" data-testid="end-replay" onMouseDown={keepFocus} onClick={onReplay}>
          <Icon name="replay" />
          Replay
        </button>
        <button type="button" className="button" data-testid="end-ask" onMouseDown={keepFocus} onClick={onAsk}>
          Ask a question
        </button>
      </div>
      {children}
    </div>
  );
}
