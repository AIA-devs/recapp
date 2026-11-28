import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type RefObject } from "react";
import { hasDone, inProgress, unknownCount, waitingCount, workPhase } from "../../../src/changes/list.js";
import { fieldKeyAction } from "../../../src/conversation/field.js";
import { useConversation, useQuestions } from "../ask/ConversationProvider";
import { clock } from "../format";
import { keepFocus } from "../player/focus";
import { useLive } from "../live/LiveProvider";
import { BackToShowButton } from "../player/ReturnToShow";
import { useMoment, useShowControls } from "../player/ShowProvider";
import { ChangeCard, pointName } from "./ChangeCard";
import { useChanges, useChangesState } from "./ChangesProvider";
import { ReviewDialog } from "./ReviewDialog";
import "./changes.css";

export function ChangesTabLabel() {
  const state = useChangesState();
  const waiting = waitingCount(state.changes);
  const busy = inProgress(state.changes).length > 0;
  return (
    <span className="changes-tab-label">
      Changes
      {waiting > 0 && (
        <span className="changes-count" data-testid="changes-count" aria-label={`, ${waiting} waiting to be sent`}>
          {waiting}
        </span>
      )}
      {busy && <span className="spinner changes-busy" aria-label=", the copy is working" data-testid="changes-busy" />}
    </span>
  );
}

function Empty() {
  return (
    <div className="ask-empty" data-testid="changes-empty">
      <h2 className="ask-empty-title">Ask for changes as you watch</h2>
      <p>When you ask in the Ask tab for something to be different, the copy of the thread notes it here with the moment and a picture of the page. You can also add one by hand below.</p>
      <p className="muted">Nothing in the project changes until you review this list and send it.</p>
    </div>
  );
}

function NewRecap() {
  const value = useChanges();
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const start = async () => {
    if (!value || busy) return;
    setBusy(true);
    setError(null);
    const done = await value.newRecap();
    setBusy(false);
    if (done.ok) setMade(done.value);
    else setError(done.error);
  };
  return (
    <div className="change-recap">
      {made !== null ? (
        <a className="control control-continue" href={`/r/${encodeURIComponent(made)}`} data-testid="new-recap-link" data-id={made}>
          Watch the recap of these changes
        </a>
      ) : (
        <button type="button" className="control control-continue" data-testid="new-recap" onClick={start} disabled={busy}>
          {busy ? "Starting the recap…" : "Make a recap of these changes"}
        </button>
      )}
      {made !== null && <p className="muted">It is being prepared now and plays as soon as the show is ready.</p>}
      {error !== null && (
        <p className="ask-error" role="alert" data-testid="new-recap-error">
          {error}
        </p>
      )}
    </div>
  );
}

function WorkReport() {
  const state = useChangesState();
  const phase = workPhase(state);
  const run = state.run;
  if (phase === "idle" && !run) return null;
  const title =
    phase === "working"
      ? "The copy of the thread is carrying out the changes"
      : phase === "waiting"
        ? "Sent. The copy of the thread starts once it has finished answering"
        : run?.done?.ok
          ? "The changes were carried out"
          : run?.done
            ? "The work is over, not everything was carried out"
            : "The copy of the thread worked on the changes";
  return (
    <section className="change-work" data-testid="work" data-phase={phase} aria-live="polite" aria-busy={phase === "working"}>
      <h2 className="change-work-title">
        {phase === "working" && <span className="spinner" aria-hidden="true" />}
        {title}
      </h2>
      {run !== null && run.text !== "" && (
        <p className="ask-answer-text change-work-text" data-testid="work-text" data-streaming={phase === "working" || undefined}>
          {run.text}
        </p>
      )}
      {phase === "working" && (run === null || run.text === "") && <p className="ask-state">It reads the requests and starts on the project. What it reports appears here.</p>}
      {phase !== "working" && phase !== "waiting" && run?.done && (
        <p className="change-work-summary" data-tone={run.done.ok ? "ok" : "bad"} data-testid="work-summary">
          {run.done.summary}
        </p>
      )}
      {phase === "finished" && hasDone(state) && <NewRecap />}
    </section>
  );
}

function AddChange() {
  const value = useChanges();
  const controls = useShowControls();
  const moment = useMoment();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const release = useRef<(() => void) | null>(null);

  useEffect(() => () => release.current?.(), []);
  useEffect(() => {
    if (open) field.current?.focus();
  }, [open]);

  const submit = async (event?: FormEvent) => {
    event?.preventDefault();
    if (!value || sending || text.trim() === "") return;
    setSending(true);
    const done = await value.add(text);
    setSending(false);
    if (done.ok) {
      setText("");
      setError(null);
      setOpen(false);
    } else {
      setError(done.error);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    event.stopPropagation();
    if (event.key === "Escape") return setOpen(false);
    const action = fieldKeyAction({
      key: event.key,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      composing: event.nativeEvent.isComposing || event.keyCode === 229,
    });
    if (action !== "send") return;
    event.preventDefault();
    void submit();
  };

  if (!open) {
    return (
      <button type="button" className="control changes-add-open" data-testid="change-add-open" onClick={() => setOpen(true)} disabled={!controls}>
        Add a change by hand
      </button>
    );
  }
  return (
    <form className="ask-form" onSubmit={submit} data-testid="change-add">
      <textarea
        ref={field}
        className="ask-field change-field"
        data-testid="change-add-field"
        rows={2}
        value={text}
        placeholder="What should be different?"
        aria-label="A change request"
        onChange={(event) => {
          setText(event.target.value);
          if (error) setError(null);
        }}
        onKeyDown={onKeyDown}
        onFocus={() => {
          release.current?.();
          release.current = controls?.suspendKeys() ?? null;
        }}
        onBlur={() => {
          release.current?.();
          release.current = null;
        }}
      />
      {error !== null && (
        <p className="ask-error" role="alert" data-testid="change-add-error">
          {error}
        </p>
      )}
      <div className="change-buttons">
        <button type="submit" className="control control-continue" data-testid="change-add-save" disabled={sending || text.trim() === ""}>
          {sending ? "Adding…" : "Add to the list"}
        </button>
        <button type="button" className="control" onClick={() => setOpen(false)} disabled={sending}>
          Cancel
        </button>
        {moment && controls && (
          <span className="ask-hint changes-at">
            At {clock(moment.frame.time)} · {pointName(controls.show, moment.frame.pointIndex)}
          </span>
        )}
      </div>
    </form>
  );
}

function useShownPanel(): [RefObject<HTMLDivElement | null>, boolean] {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const panel = ref.current?.closest<HTMLElement>('[role="tabpanel"]');
    if (!panel) return;
    const check = () => setShown(!panel.hidden);
    check();
    const observer = new MutationObserver(check);
    observer.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
    return () => observer.disconnect();
  }, []);
  return [ref, shown];
}

function Dock({ onReview }: { onReview: () => void }) {
  const live = useLive();
  const [ref, shown] = useShownPanel();
  const state = useChangesState();
  const conversation = useConversation();
  const busy = inProgress(state.changes);
  const waiting = waitingCount(state.changes);
  const unknown = unknownCount(state.changes);
  const working = busy.length > 0;
  return (
    <div className="ask-dock changes-dock" data-testid="changes-dock" ref={ref}>
      {working ? (
        <p className="ask-notice" role="status" data-testid="changes-working">
          The copy of the thread is working on {busy.length === 1 ? "a change" : `${busy.length} changes`}. Questions wait until it has finished.
        </p>
      ) : (
        <p className="ask-notice" role="status" data-testid="changes-waiting">
          {waiting === 0
            ? "Nothing is waiting to be sent."
            : `${waiting === 1 ? "One change is" : `${waiting} changes are`} waiting to be sent${unknown === 0 ? "." : `, and ${unknown === waiting ? (waiting === 1 ? "it" : "all of them") : unknown === 1 ? "one of them" : `${unknown} of them`} may be done already.`}`}
        </p>
      )}
      {conversation?.connection === "lost" && (
        <p className="ask-notice" data-tone="warn" role="status" data-testid="changes-connection">
          The connection to RECAPP dropped. Reconnecting… Nothing is lost: the list comes back once it is.
        </p>
      )}
      {conversation?.connection === "replaced" && (
        <div className="ask-notice ask-replaced" data-tone="warn" role="status" data-testid="changes-replaced">
          <p>This recap is open in too many tabs, so this one stopped getting updates.</p>
          <button type="button" className="control ask-retry" onMouseDown={keepFocus} onClick={conversation.reconnect}>
            Reconnect this tab
          </button>
        </div>
      )}
      {shown && <BackToShowButton hidden={live?.view === "going" || live?.view === "live"} />}
      <AddChange />
      <button type="button" className="control control-continue changes-review" data-testid="changes-review" onClick={onReview} disabled={working || waiting === 0}>
        {waiting === 0 ? "Review and send" : `Review and send ${waiting === 1 ? "1 change" : `${waiting} changes`}`}
      </button>
    </div>
  );
}

export function ChangesTab() {
  const value = useChanges();
  const state = useChangesState();
  const conversation = useConversation();
  const questions = useQuestions();
  const controls = useShowControls();
  const [reviewing, setReviewing] = useState(false);
  const questionText = useMemo(() => new Map(questions.map((question) => [question.id, question.text])), [questions]);
  const seek = useCallback((ms: number) => conversation?.seek(ms), [conversation]);
  const close = useCallback(() => setReviewing(false), []);
  if (!value) return null;
  const show = controls?.show ?? null;
  return (
    <div className="ask changes" data-testid="changes">
      {state.changes.length === 0 ? (
        <Empty />
      ) : (
        <ol className="ask-list" data-testid="change-list">
          {state.changes.map((change) => (
            <ChangeCard key={change.id} change={change} show={show} question={change.questionId === null ? null : (questionText.get(change.questionId) ?? null)} onSeek={seek} />
          ))}
        </ol>
      )}
      <WorkReport />
      <Dock onReview={() => setReviewing(true)} />
      <ReviewDialog open={reviewing} onClose={close} />
    </div>
  );
}
