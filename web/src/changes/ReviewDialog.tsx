import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { COLLECT_MODE } from "../../../src/changes/feedback.js";
import { differences, differenceText, freeze, leftOutByDefault, notedSince, type WorkSettings } from "../../../src/changes/review.js";
import { isSendable } from "../../../src/changes/shape.js";
import type { ChangeRequest, Mismatch } from "../../../src/changes/types.js";
import { clock } from "../format";
import { useReturnToShow } from "../player/ReturnToShow";
import { useMoment, useShowControls } from "../player/ShowProvider";
import { useChanges, useChangesState } from "./ChangesProvider";

function firstLine(text: string): string {
  const line = text.split("\n")[0] ?? "";
  return line.length > 120 ? `${line.slice(0, 117)}…` : line;
}

interface Refusal {
  error: string;
  changed: Mismatch[];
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
  const currentRef = useRef(state.changes);
  currentRef.current = state.changes;
  const dialog = useRef<HTMLDialogElement>(null);
  const [snapshot, setSnapshot] = useState<ChangeRequest[]>([]);
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const [settings, setSettings] = useState<WorkSettings | null>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<Refusal | null>(null);

  const review = useCallback(async () => {
    const taken = currentRef.current.filter(isSendable);
    setSnapshot(taken);
    setLeft(leftOutByDefault(taken));
    setRefusal(null);
    setError(null);
    setSettings(null);
    setLoading("Asking RECAPP how the copy would work…");
    const found = await value?.settings();
    if (!found) return;
    if (found.ok) {
      setSettings(found.value);
      setLoading(null);
    } else {
      setLoading(null);
      setError(found.error);
    }
  }, [value]);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) {
      leaveRef.current();
      element.showModal();
      void review();
    }
    if (!open && element.open) element.close();
  }, [open, review]);

  useEffect(() => {
    if (!open) return;
    return controls?.suspendKeys();
  }, [open, controls]);

  const frozen = useMemo(() => (value && settings ? freeze(value.recap, snapshot, left, settings) : null), [value, settings, snapshot, left]);
  const drift = useMemo(() => (frozen ? differences(frozen.items, state.changes) : []), [frozen, state.changes]);
  const extra = useMemo(() => (frozen ? notedSince(frozen, new Set(snapshot.map((change) => change.id)), state.changes) : []), [frozen, snapshot, state.changes]);

  const toggle = (change: ChangeRequest, keep: boolean) => {
    setLeft((current) => {
      const next = new Set(current);
      if (keep) next.delete(change.id);
      else next.add(change.id);
      return next;
    });
  };

  const send = async () => {
    if (!value || !frozen || sending || frozen.items.length === 0 || drift.length > 0) return;
    setSending(true);
    setError(null);
    const done = await value.send(frozen);
    setSending(false);
    if (done.ok) return onClose();
    if (done.refused) setRefusal({ error: done.error, changed: done.refused.changed });
    else setError(done.error);
  };

  const count = frozen?.items.length ?? 0;
  const changedNow = refusal?.changed.length ? refusal.changed : drift;
  const stale = refusal !== null || drift.length > 0;
  const collect = settings?.mode === COLLECT_MODE;
  const whom = collect ? "the recapp team" : "the copy of the thread";
  return (
    <dialog ref={dialog} className="changes-dialog" data-testid="review" aria-labelledby="review-title" onClose={onClose} onCancel={onClose}>
      <div className="changes-dialog-body">
        <h2 id="review-title" className="changes-dialog-title">
          {count === 0 ? "Choose what to send" : `Send ${count === 1 ? "this change" : `these ${count} changes`} to ${whom}?`}
        </h2>
        {settings === null ? null : collect ? (
          <p className="changes-dialog-lead" data-testid="review-collect">
            {settings.summary}
          </p>
        ) : (
          <p className="changes-dialog-lead">
            The copy changes files in <code className="changes-path">{value?.recap.session.cwd ?? "the project"}</code>. Questions wait until it has finished.
          </p>
        )}
        {settings !== null && !collect && (
          <div className="changes-mode" data-testid="review-mode" data-mode={settings.mode}>
            <p className="label changes-label">Permission mode: {settings.mode}</p>
            <p className="changes-mode-text">{settings.summary}</p>
          </div>
        )}
        {loading !== null && (
          <p className="ask-state">
            <span className="spinner" aria-hidden="true" />
            {loading}
          </p>
        )}
        {stale && (
          <div className="ask-notice changes-stale" data-tone="bad" role="alert" data-testid="review-stale">
            <p className="strong">{refusal?.error ?? "The list changed after you opened this. Read it again before you send it."}</p>
            {changedNow.length > 0 && <p>{differenceText(changedNow, frozen?.items ?? snapshot)}</p>}
            <button type="button" className="control" data-testid="review-again" onClick={() => void review()}>
              Read it again
            </button>
          </div>
        )}
        {snapshot.length > 0 && (
          <fieldset className="changes-choice">
            <legend className="label changes-label">Send</legend>
            {snapshot.map((change) => (
              <label key={change.id} className="changes-option">
                <input
                  type="checkbox"
                  checked={!left.has(change.id)}
                  onChange={(event) => toggle(change, event.target.checked)}
                  onKeyDown={(event) => {
                    if (event.key !== "Enter") return;
                    event.preventDefault();
                    toggle(change, left.has(change.id));
                  }}
                  data-testid="review-option"
                  data-id={change.id}
                />
                <span className="changes-option-time">{clock(change.at.time)}</span>
                <span className="changes-option-text">{firstLine(change.text)}</span>
                {change.uncertain && <span className="changes-option-note">may be done already</span>}
              </label>
            ))}
          </fieldset>
        )}
        {extra.length > 0 && (
          <p className="muted" data-testid="review-extra">
            {extra.length === 1 ? "One more change was" : `${extra.length} more changes were`} noted after you opened this. Read it again to include {extra.length === 1 ? "it" : "them"}.
          </p>
        )}
        {frozen !== null && count > 0 && (
          <>
            <h3 className="label changes-label">{collect ? "Exactly what the team receives" : "Exactly what the copy receives"}</h3>
            <pre className="changes-prompt" data-testid="review-prompt" tabIndex={0}>
              {frozen.prompt}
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
        <button type="button" className="button" data-testid="review-cancel" onClick={onClose} disabled={sending}>
          Cancel
        </button>
        <button type="button" className="button button-primary" data-testid="review-send" onClick={send} disabled={sending || count === 0 || frozen === null || stale}>
          {sending ? "Sending…" : count === 0 ? "Send" : `Send ${count === 1 ? "1 change" : `${count} changes`}`}
        </button>
      </div>
    </dialog>
  );
}
