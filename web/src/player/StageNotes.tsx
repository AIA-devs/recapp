import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { isChange } from "../../../src/changes/shape.js";
import { momentOf } from "../../../src/conversation/moment.js";
import { changesUrl, useChanges } from "../changes/ChangesProvider";
import { useLive } from "../live/LiveProvider";
import { useMoment, useShowControls } from "./ShowProvider";
import "./stage-notes.css";

export function StageTag({ text }: { text: string }) {
  const [slot, setSlot] = useState<Element | null>(null);
  useEffect(() => setSlot(document.querySelector(".chrome-address")), []);
  const tag = (
    <div className="stage-tag" data-testid="stage-tag" aria-hidden="true">
      <span className="stage-tag-dot" />
      {text}
    </div>
  );
  return slot ? createPortal(tag, slot) : tag;
}

const ASK_TYPING_SHARE = 0.35;

export function AskedBubble({ text, share }: { text: string; share: number }) {
  const shown = text.slice(0, Math.ceil(text.length * Math.min(1, share / ASK_TYPING_SHARE)));
  return (
    <div className="asked" data-testid="asked">
      <span className="asked-who">People ask</span>
      <span className="asked-text">
        {shown}
        {shown.length < text.length && <span className="asked-caret" aria-hidden="true" />}
      </span>
    </div>
  );
}

const noted = new Set<string>();

function useNotedChange(text: string): void {
  const changes = useChanges();
  const controls = useShowControls();
  const moment = useMoment();
  const live = useLive();
  const once = useRef(false);
  useEffect(() => {
    if (once.current || !changes || !controls || !moment) return;
    once.current = true;
    const key = `${changes.recap.id}:${text}`;
    if (noted.has(key) || changes.list.getState().changes.some((change) => change.text === text)) return;
    noted.add(key);
    const at = momentOf(controls.show, moment.frame);
    void fetch(changesUrl(changes.recap.id), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, at, live: live?.view === "live" }), cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((value: unknown) => {
        if (isChange(value)) changes.list.receive({ event: "change", data: value });
      })
      .catch(() => noted.delete(key));
  }, [changes, controls, moment, live, text]);
}

export function ChangeCard({ text, agent, next }: { text: string; agent: string; next: string }) {
  useNotedChange(text);
  return (
    <div className="change-note" data-testid="change-note" role="status">
      <span className="change-note-head">
        <span className="stage-tag-dot" aria-hidden="true" />
        Added to your changes for {agent}
      </span>
      <span className="change-note-text">{text}</span>
      {next !== "" && <span className="change-note-next">{next}</span>}
    </div>
  );
}
