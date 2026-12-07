import { useState } from "react";
import type { FamilyNode } from "../../../src/player/family.js";
import type { DiveAnchor, RecapSummary } from "../../../src/recap.js";
import { Chip } from "../Chip";
import { clock, RECAP_STATUS } from "../format";
import { Icon } from "../Icon";
import { keepFocus } from "../player/focus";
import { useRecaps } from "./RecapsProvider";
import { subjectOf } from "./started";
import "./recaps.css";

export function RecapsTabLabel() {
  const recaps = useRecaps();
  const below = recaps?.below ?? 0;
  return (
    <span className="recaps-tab-label">
      Recaps
      {below > 0 && (
        <span className="recaps-count" data-testid="recaps-count" aria-label={`, ${below} made from this one`}>
          {below}
        </span>
      )}
    </span>
  );
}

function nameOf(recap: RecapSummary): string {
  if (recap.title !== null) return recap.title;
  const subject = subjectOf(recap);
  if (recap.status === "failed") return subject ?? "A recapp that failed";
  return subject ? `Preparing: ${subject}` : "Preparing a recapp";
}

function fromOf(anchor: DiveAnchor | null): string | null {
  if (!anchor) return null;
  const parts = [anchor.pointIndex === null ? null : `point ${anchor.pointIndex + 1}`, anchor.element?.label ?? anchor.screen?.path ?? null].filter((part) => part !== null);
  return `from ${parts.length > 0 ? parts.join(" · ") : clock(anchor.time)}`;
}

function Row({ recap, current }: { recap: RecapSummary; current: boolean }) {
  const from = fromOf(recap.anchor);
  const body = (
    <>
      <span className="recaps-head">
        <Chip label={RECAP_STATUS[recap.status] ?? RECAP_STATUS.preparing} testId="recaps-status" />
        <span className="recaps-title" title={nameOf(recap)}>
          {nameOf(recap)}
        </span>
      </span>
      {from !== null && (
        <span className="recaps-from" data-testid="recaps-from">
          {from}
        </span>
      )}
    </>
  );
  if (current) {
    return (
      <div className="recaps-row" aria-current="page" data-testid="recaps-here">
        {body}
      </div>
    );
  }
  return (
    <a className="recaps-row" href={`/r/${encodeURIComponent(recap.id)}`} data-testid="recaps-link">
      {body}
    </a>
  );
}

function Branch({ node, currentId, closed, toggle }: { node: FamilyNode; currentId: string; closed: ReadonlySet<string>; toggle: (id: string) => void }) {
  const { recap } = node;
  const branches = node.children.length > 0;
  const open = !closed.has(recap.id);
  return (
    <li className="recaps-node" data-testid="recaps-node" data-id={recap.id} data-current={recap.id === currentId || undefined}>
      <div className="recaps-line">
        {branches ? (
          <button type="button" className="recaps-toggle" data-testid="recaps-toggle" aria-expanded={open} aria-label={`${open ? "Hide" : "Show"} the recaps made from ${nameOf(recap)}`} onMouseDown={keepFocus} onClick={() => toggle(recap.id)}>
            <Icon name="chevron-right" />
          </button>
        ) : (
          <span className="recaps-toggle" aria-hidden="true" />
        )}
        <Row recap={recap} current={recap.id === currentId} />
      </div>
      {branches && open && (
        <ul className="recaps-children">
          {node.children.map((child) => (
            <Branch key={child.recap.id} node={child} currentId={currentId} closed={closed} toggle={toggle} />
          ))}
        </ul>
      )}
    </li>
  );
}

export function RecapsTab() {
  const recaps = useRecaps();
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const family = recaps?.family ?? null;
  const toggle = (id: string) =>
    setClosed((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <div className="recaps" data-testid="recaps">
      {recaps?.state === "loading" ? (
        <p className="recaps-quiet">Loading…</p>
      ) : family === null || family.root.children.length === 0 ? (
        <p className="recaps-quiet" data-testid="recaps-empty">
          Choose &ldquo;Recap this&rdquo; in Ask, or ask by voice for a recap of a part.
        </p>
      ) : (
        <ul className="recaps-tree" data-testid="recaps-tree">
          <Branch node={family.root} currentId={family.current.recap.id} closed={closed} toggle={toggle} />
        </ul>
      )}
    </div>
  );
}
