import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { NEW_AGENT_ID, ORIGIN_FALLBACK_NAME } from "../../../src/agents/agent-names.js";
import type { LocalAgent } from "../../../src/agents/types.js";
import { COLLECT_MODE } from "../../../src/changes/feedback.js";
import { routeFor, type Plan } from "../../../src/changes/handoff.js";
import { differences, differenceText, freeze, leftOutByDefault, notedSince, type WorkSettings } from "../../../src/changes/review.js";
import { isSendable } from "../../../src/changes/shape.js";
import type { ChangeRequest, Mismatch } from "../../../src/changes/types.js";
import { Chip } from "../Chip";
import { clock, type Label } from "../format";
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

export function agentTag(agent: LocalAgent): Label {
  if (agent.kind === "new") return { text: "new", tone: "accent" };
  if (agent.kind === "thread") return { text: "not running", tone: "idle" };
  return agent.status === "busy" ? { text: "busy", tone: "warn" } : { text: "idle", tone: "ok" };
}

export function agentLabel(agent: LocalAgent): string {
  if (agent.id === NEW_AGENT_ID) return agent.name;
  if (!agent.origin) return agent.name;
  return agent.name === ORIGIN_FALLBACK_NAME ? "This thread" : `${agent.name} (this thread)`;
}

function counted(count: number, one: string, many: string): string {
  return count === 1 ? `1 ${one}` : `${count} ${many}`;
}

export function sendLabel(changes: number, agents: number): string {
  if (changes === 0) return "Send";
  if (agents === 0) return `Send ${counted(changes, "change", "changes")}`;
  return `Send ${counted(changes, "change", "changes")} to ${counted(agents, "agent", "agents")}`;
}

function AgentChoice({ change, plan, chosen, onChoose }: { change: ChangeRequest; plan: Plan; chosen: string; onChoose: (id: string) => void }) {
  const route = plan.routes.find((candidate) => candidate.id === change.id) ?? { ...routeFor(plan.routes, change.id, plan.agents), reason: "" };
  const agent = plan.agents.find((candidate) => candidate.id === chosen) ?? null;
  const moved = chosen !== route.agent;
  return (
    <div className="changes-route" data-testid="review-route" data-id={change.id} data-agent={chosen}>
      <p className="changes-route-head">
        <span className="changes-route-arrow" aria-hidden="true">
          →
        </span>
        <span className="changes-route-name" data-testid="review-agent">
          {agent ? agentLabel(agent) : "An agent that is gone"}
        </span>
        {agent && <Chip label={agentTag(agent)} testId="review-agent-tag" />}
      </p>
      {!moved && route.reason !== "" && (
        <p className="changes-route-reason" data-testid="review-reason">
          {route.reason}
        </p>
      )}
      {agent?.where && <p className="changes-route-reason">In {agent.where}</p>}
      {agent?.problem && (
        <p className="changes-route-reason" data-tone="bad">
          {agent.problem}
        </p>
      )}
      <label className="changes-route-move">
        <span className="changes-route-move-label">Send to</span>
        <select className="control changes-route-select" value={chosen} onChange={(event) => onChoose(event.target.value)} data-testid="review-agent-select" aria-label={`Agent for “${firstLine(change.text)}”`}>
          {plan.agents.map((candidate) => (
            <option key={candidate.id} value={candidate.id} disabled={candidate.problem !== null && candidate.id !== chosen}>
              {agentLabel(candidate)}
              {candidate.kind === "running" ? ` · ${candidate.status}` : candidate.kind === "thread" ? " · not running" : ""}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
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
  const round = useRef(0);
  const [snapshot, setSnapshot] = useState<ChangeRequest[]>([]);
  const [left, setLeft] = useState<ReadonlySet<string>>(new Set());
  const [settings, setSettings] = useState<WorkSettings | null>(null);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [chosen, setChosen] = useState<ReadonlyMap<string, string>>(new Map());
  const [loading, setLoading] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refusal, setRefusal] = useState<Refusal | null>(null);

  const review = useCallback(async () => {
    const mine = ++round.current;
    const taken = currentRef.current.filter(isSendable);
    setSnapshot(taken);
    setLeft(leftOutByDefault(taken));
    setRefusal(null);
    setError(null);
    setSettings(null);
    setPlan(null);
    setChosen(new Map());
    setLoading("Asking RECAPP how the agents would work…");
    const found = await value?.settings();
    if (!found || mine !== round.current) return;
    if (!found.ok) {
      setLoading(null);
      setError(found.error);
      return;
    }
    setSettings(found.value);
    if (found.value.mode === COLLECT_MODE || taken.length === 0) {
      setLoading(null);
      return;
    }
    setLoading("Choosing an agent for each change…");
    const planned = await value?.plan(taken.map((change) => change.id));
    if (!planned || mine !== round.current) return;
    setLoading(null);
    if (planned.ok) setPlan(planned.value);
    else setError(planned.error);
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

  const collect = settings?.mode === COLLECT_MODE;
  const frozen = useMemo(() => (value && settings ? freeze(value.recap, snapshot, left, settings, plan, chosen) : null), [value, settings, snapshot, left, plan, chosen]);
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

  const choose = (change: ChangeRequest, agent: string) => {
    setChosen((current) => new Map(current).set(change.id, agent));
  };

  const count = frozen?.items.length ?? 0;
  const agents = frozen?.handoffs.length ?? 0;
  const ready = frozen !== null && count > 0 && (collect || (plan !== null && agents > 0));
  const blocked = frozen?.handoffs.some((handoff) => handoff.agent.problem !== null) ?? false;
  const works = frozen?.handoffs.some((handoff) => handoff.agent.kind !== "running") ?? false;

  const send = async () => {
    if (!value || !frozen || sending || !ready || blocked || drift.length > 0) return;
    setSending(true);
    setError(null);
    const done = await value.send(frozen);
    setSending(false);
    if (done.ok) return onClose();
    if (done.refused) setRefusal({ error: done.error, changed: done.refused.changed });
    else setError(done.error);
  };

  const changedNow = refusal?.changed.length ? refusal.changed : drift;
  const stale = refusal !== null || drift.length > 0;
  const single = frozen?.handoffs.length === 1 ? frozen.handoffs[0] : null;
  const title =
    count === 0
      ? "Choose what to send"
      : collect
        ? `Send ${count === 1 ? "this change" : `these ${count} changes`}?`
        : single
          ? `Send ${count === 1 ? "this change" : `these ${count} changes`} to ${agentLabel(single.agent)}?`
          : `Send ${count === 1 ? "this change" : `these ${count} changes`} to the agents?`;
  return (
    <dialog ref={dialog} className="changes-dialog" data-testid="review" aria-labelledby="review-title" onClose={onClose} onCancel={onClose}>
      <div className="changes-dialog-body">
        <h2 id="review-title" className="changes-dialog-title">
          {title}
        </h2>
        {settings === null ? null : collect ? (
          <p className="changes-dialog-lead" data-testid="review-collect">
            {settings.summary}
          </p>
        ) : (
          <p className="changes-dialog-lead">
            Each change goes to the agent shown under it, in <code className="changes-path">{value?.recap.session.cwd ?? "the project"}</code>. A running agent gets it as a message and works on it in its own session. Nothing is sent before you press Send, and questions wait while RECAPP hands the changes over.
          </p>
        )}
        {settings !== null && !collect && works && (
          <div className="changes-mode" data-testid="review-mode" data-mode={settings.mode}>
            <p className="label changes-label">Permission mode of an agent RECAPP starts or continues: {settings.mode}</p>
            <p className="changes-mode-text">{settings.summary}</p>
          </div>
        )}
        {loading !== null && (
          <p className="ask-state" data-testid="review-loading">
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
              <div key={change.id} className="changes-choice-item">
                <label className="changes-option">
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
                {plan !== null && !collect && !left.has(change.id) && (
                  <AgentChoice change={change} plan={plan} chosen={frozen?.routes.find((route) => route.id === change.id)?.agent ?? routeFor(plan.routes, change.id, plan.agents).agent} onChoose={(agent) => choose(change, agent)} />
                )}
              </div>
            ))}
          </fieldset>
        )}
        {extra.length > 0 && (
          <p className="muted" data-testid="review-extra">
            {extra.length === 1 ? "One more change was" : `${extra.length} more changes were`} noted after you opened this. Read it again to include {extra.length === 1 ? "it" : "them"}.
          </p>
        )}
        {frozen !== null && count > 0 && collect && (
          <>
            <h3 className="label changes-label">Exactly what is kept</h3>
            <pre className="changes-prompt" data-testid="review-prompt" tabIndex={0}>
              {frozen.prompt}
            </pre>
          </>
        )}
        {frozen !== null && count > 0 && !collect && frozen.handoffs.length > 0 && (
          <div className="changes-messages">
            <h3 className="label changes-label">Exactly what each agent receives</h3>
            {frozen.handoffs.map((handoff) => (
              <details key={handoff.agent.id} className="changes-message" data-testid="review-message" data-agent={handoff.agent.id} data-kind={handoff.agent.kind}>
                <summary className="changes-message-summary">
                  {agentLabel(handoff.agent)} · {counted(handoff.changes.length, "change", "changes")}
                </summary>
                {handoff.agent.holds && (
                  <p className="changes-route-reason" data-tone="warn" data-testid="review-holds">
                    {handoff.agent.name} runs without asking for permissions, so it holds RECAPP's message until you approve it in that session.
                  </p>
                )}
                <pre className="changes-prompt" data-testid="review-prompt" tabIndex={0}>
                  {handoff.text}
                </pre>
              </details>
            ))}
          </div>
        )}
        {error !== null && (
          <div className="changes-error">
            <p className="ask-error" role="alert" data-testid="review-error">
              {error}
            </p>
            {!collect && settings !== null && plan === null && loading === null && (
              <button type="button" className="control" onClick={() => void review()}>
                Try again
              </button>
            )}
          </div>
        )}
      </div>
      <div className="changes-dialog-actions">
        <button type="button" className="button" data-testid="review-cancel" onClick={onClose} disabled={sending}>
          Cancel
        </button>
        <button type="button" className="button button-primary" data-testid="review-send" onClick={send} disabled={sending || !ready || blocked || stale}>
          {sending ? "Sending…" : collect ? (count === 0 ? "Send" : `Send ${counted(count, "change", "changes")}`) : sendLabel(count, agents)}
        </button>
      </div>
    </dialog>
  );
}
