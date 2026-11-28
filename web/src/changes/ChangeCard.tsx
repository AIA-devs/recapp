import { memo, useEffect, useRef, useState, type FormEvent } from "react";
import { ORIGIN_FALLBACK_NAME } from "../../../src/agents/agent-names.js";
import { isSendable } from "../../../src/changes/shape.js";
import type { ChangeAgent, ChangeRequest, ChangeStatus } from "../../../src/changes/types.js";
import { placeOf } from "../../../src/conversation/moment.js";
import type { Show } from "../../../src/player/frame.js";
import { answerPictureUrl } from "../api";
import { MomentLink } from "../ask/AnswerText";
import { Chip } from "../Chip";
import { clock, type Label } from "../format";
import { Icon } from "../Icon";
import { useShowControls } from "../player/ShowProvider";
import { useChanges } from "./ChangesProvider";

export const CHANGE_STATUS: Record<ChangeStatus, Label> = {
  noted: { text: "Noted", tone: "idle" },
  sent: { text: "Sent", tone: "warn" },
  working: { text: "Working", tone: "warn" },
  handed: { text: "Handed", tone: "warn" },
  done: { text: "Done", tone: "ok" },
  failed: { text: "Failed", tone: "bad" },
  collected: { text: "Not carried out", tone: "idle" },
};

export const NOT_KNOWN_STATUS: Label = { text: "Not known", tone: "warn" };

export function statusOf(change: ChangeRequest): Label {
  return change.status === "failed" && change.uncertain ? NOT_KNOWN_STATUS : CHANGE_STATUS[change.status];
}

export function pointName(show: Show | null, pointIndex: number): string {
  if (!show) return `Point ${pointIndex + 1}`;
  const place = placeOf(show, pointIndex);
  return place.number === null ? place.title : `${place.number}. ${place.title}`;
}

function pointTag(show: Show | null, pointIndex: number): string {
  if (!show) return `Point ${pointIndex + 1}`;
  const place = placeOf(show, pointIndex);
  return place.number === null ? place.title : `${place.number} · ${place.title}`;
}

function Editor({ change, onDone }: { change: ChangeRequest; onDone: () => void }) {
  const value = useChanges();
  const controls = useShowControls();
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(change.text);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const release = controls?.suspendKeys() ?? null;
    const element = field.current;
    if (element) {
      element.focus();
      element.setSelectionRange(element.value.length, element.value.length);
    }
    return () => release?.();
  }, [controls]);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!value || saving) return;
    if (text.trim() === change.text) return onDone();
    setSaving(true);
    const done = await value.edit(change.id, text);
    setSaving(false);
    if (done.ok) onDone();
    else setError(done.error);
  };

  return (
    <form className="change-editor" onSubmit={save} data-testid="change-editor">
      <textarea
        ref={field}
        className="ask-field change-field"
        data-testid="change-field"
        aria-label="The change request"
        value={text}
        rows={4}
        onChange={(event) => {
          setText(event.target.value);
          if (error) setError(null);
        }}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Escape") onDone();
        }}
      />
      {error !== null && (
        <p className="ask-error" role="alert" data-testid="change-error">
          {error}
        </p>
      )}
      <div className="change-buttons">
        <button type="button" className="control" data-testid="change-cancel" onClick={onDone} disabled={saving}>
          Cancel
        </button>
        <button type="submit" className="control control-continue" data-testid="change-save" disabled={saving || text.trim() === ""}>
          {saving ? "Saving…" : "Save"}
        </button>
      </div>
    </form>
  );
}

export function agentName(agent: ChangeAgent | null): string {
  if (!agent) return "the agent";
  if (agent.kind === "thread") return agent.name === ORIGIN_FALLBACK_NAME ? "this thread" : `${agent.name} (this thread)`;
  return agent.name;
}

export function agentSubject(agent: ChangeAgent | null): string {
  if (agent?.kind === "new") return "A new agent";
  const name = agentName(agent);
  return `${name.charAt(0).toUpperCase()}${name.slice(1)}`;
}

function Progress({ status, agent }: { status: ChangeStatus; agent: ChangeAgent | null }) {
  if (status === "working") {
    return (
      <p className="ask-state" data-testid="change-state">
        <span className="spinner" aria-hidden="true" />
        {agentSubject(agent)} is carrying this out…
      </p>
    );
  }
  if (status === "sent") {
    return (
      <p className="ask-state" data-testid="change-state">
        Sent. It goes to {agentName(agent)} once the copy of the thread has finished answering.
      </p>
    );
  }
  if (status === "handed") {
    return (
      <p className="ask-state" data-testid="change-state">
        <span className="spinner" aria-hidden="true" />
        Waiting for the reply of {agentName(agent)}…
      </p>
    );
  }
  return null;
}

export const ChangeCard = memo(function ChangeCard({ change, show, question, onSeek }: { change: ChangeRequest; show: Show | null; question: string | null; onSeek: (ms: number) => void }) {
  const value = useChanges();
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const recapId = value?.recap.id ?? "";
  const changeable = isSendable(change);
  const where = pointTag(show, change.at.pointIndex);

  useEffect(() => {
    if (!changeable) setEditing(false);
  }, [changeable]);

  const remove = async () => {
    if (!value || removing) return;
    setRemoving(true);
    const done = await value.remove(change.id);
    setRemoving(false);
    if (!done.ok) setError(done.error);
  };

  return (
    <li className="change-item" data-testid="change" data-id={change.id} data-status={change.status} data-uncertain={change.uncertain || undefined}>
      <div className="change-card">
        <div className="change-head">
          <MomentLink time={change.at.time} onSeek={onSeek} className="time-link" testId="change-moment" title={`Go to ${clock(change.at.time)}, where this was noted`}>
            {clock(change.at.time)}
          </MomentLink>
          <span className="change-point" title={where}>
            {where}
          </span>
          <Chip label={statusOf(change)} testId="change-status" />
        </div>
        <div className="change-body">
          {change.picture !== null && (
            <a className="change-picture" href={answerPictureUrl(recapId, change.picture)} target="_blank" rel="noreferrer" title="Open the picture">
              <img src={answerPictureUrl(recapId, change.picture)} alt={`The page when this was noted, at ${clock(change.at.time)}`} loading="lazy" data-testid="change-picture" />
            </a>
          )}
          {editing ? (
            <Editor change={change} onDone={() => setEditing(false)} />
          ) : (
            <p className="change-text" data-testid="change-text">
              {change.text}
            </p>
          )}
        </div>
        {question !== null && (
          <p className="change-source" data-testid="change-source">
            Noted while answering “{question}”
          </p>
        )}
        {change.agent && (
          <p className="change-agent" data-testid="change-agent" data-kind={change.agent.kind}>
            To {agentName(change.agent)}
          </p>
        )}
        {!editing && changeable && (
          <div className="change-actions">
            <button type="button" className="icon-button" data-testid="change-edit" aria-label="Edit" title="Edit" onClick={() => setEditing(true)}>
              <Icon name="pen" />
            </button>
            <button type="button" className="icon-button" data-testid="change-remove" aria-label="Remove" title={removing ? "Removing…" : "Remove"} aria-busy={removing || undefined} onClick={remove} disabled={removing}>
              <Icon name="trash" />
            </button>
          </div>
        )}
        {error !== null && (
          <p className="ask-error" role="alert">
            {error}
          </p>
        )}
      </div>
      <Progress status={change.status} agent={change.agent ?? null} />
      {change.result !== null && (change.status === "done" || change.status === "failed" || change.status === "collected" || change.status === "handed") && (
        <p className="change-result" data-tone={change.status === "failed" ? (change.uncertain ? "warn" : "bad") : change.status === "handed" || change.status === "collected" ? "warn" : "ok"} data-testid="change-result">
          {change.result}
        </p>
      )}
    </li>
  );
});
