import { useEffect, useMemo, useRef, useState } from "react";
import { chosenChanges } from "../../../src/changes/list.js";
import { workPrompt } from "../../../src/changes/prompt.js";
import type { ChangeRequest } from "../../../src/changes/types.js";
import { clock } from "../format";
import { useReturnToShow } from "../player/ReturnToShow";
import { useMoment, useShowControls } from "../player/ShowProvider";
import { useChanges, useChangesState } from "./ChangesProvider";

function firstLine(text: string): string {
  const line = text.split("\n")[0] ?? "";
  return line.length > 120 ? `${line.slice(0, 117)}…` : line;
}

export function ReviewDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const value = useChanges();
  const state = useChangesState();
  const controls = useShowControls();
  const moment = useMoment();
  const back = useReturnToShow();
  const leaveRef = useRef<() => void>(() => {});
  leaveRef.current = () => {
    if (back && moment) back.leave(moment.frame.time);
    else controls?.player.pause();
  };
  const dialog = useRef<HTMLDialogElement>(null);
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sendable = useMemo(() => state.changes.filter((change) => change.status === "noted" || change.status === "failed"), [state.changes]);
  const chosen = useMemo(() => chosenChanges(state.changes, left), [state.changes, left]);
  const prompt = useMemo(() => (value && chosen.length > 0 ? workPrompt(value.recap, chosen) : ""), [value, chosen]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      setLeft(new Set());
      setError(null);
      leaveRef.current();
      element.showModal();
    }
    if (!open && element.open) element.close();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    return controls?.suspendKeys();
  }, [open, controls]);

  const toggle = (change: ChangeRequest, keep: boolean) => {
    setLeft((current) => {
      const next = new Set(current);
      if (keep) next.delete(change.id);
      else next.add(change.id);
      return next;
    });
  };

  const send = async () => {
    if (!value || sending || chosen.length === 0) return;
    setSending(true);
    setError(null);
    const done = await value.send(chosen.map((change) => change.id));
    setSending(false);
    if (done.ok) onClose();
    else setError(done.error);
  };

  const count = chosen.length;
  return (
    <dialog ref={dialog} className="changes-dialog" data-testid="review" aria-labelledby="review-title" onClose={onClose} onCancel={onClose}>
      <div className="changes-dialog-body">
        <h2 id="review-title" className="changes-dialog-title">
          {count === 0 ? "Choose what to send" : `Send ${count === 1 ? "this change" : `these ${count} changes`} to the copy of the thread?`}
        </h2>
        <p className="changes-dialog-lead">
          The copy changes files in <code className="changes-path">{value?.recap.session.cwd ?? "the project"}</code> with the permissions your agent normally has there. Whatever would need your approval is refused, since nobody is there to give it. Questions wait until it has finished.
        </p>
        {sendable.length > 1 && (
          <fieldset className="changes-choice">
            <legend className="changes-label">Send</legend>
            {sendable.map((change) => (
              <label key={change.id} className="changes-option">
                <input type="checkbox" checked={!left.has(change.id)} onChange={(event) => toggle(change, event.target.checked)} data-testid="review-option" />
                <span className="ask-moment-time">{clock(change.at.time)}</span>
                <span className="changes-option-text">{firstLine(change.text)}</span>
              </label>
            ))}
          </fieldset>
        )}
        {count > 0 && (
          <>
            <h3 className="changes-label">Exactly what the copy receives</h3>
            <pre className="changes-prompt" data-testid="review-prompt" tabIndex={0}>
              {prompt}
            </pre>
          </>
        )}
        {error !== null && (
          <p className="ask-error" role="alert" data-testid="review-error">
            {error}
          </p>
        )}
      </div>
      <div className="changes-dialog-actions">
        <button type="button" className="control" data-testid="review-cancel" onClick={onClose} disabled={sending}>
          Cancel
        </button>
        <button type="button" className="control control-continue" data-testid="review-send" onClick={send} disabled={sending || count === 0}>
          {sending ? "Sending…" : count === 0 ? "Send" : `Send ${count === 1 ? "1 change" : `${count} changes`}`}
        </button>
      </div>
    </dialog>
  );
}
