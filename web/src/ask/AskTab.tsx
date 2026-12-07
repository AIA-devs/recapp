import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { isGoOn } from "../../../src/conversation/goOn.js";
import type { Question, QuestionAction } from "../../../src/ask/types.js";
import { aheadOf, answering } from "../../../src/conversation/conversation.js";
import { insideOf, placeOf } from "../../../src/conversation/moment.js";
import { DENIED } from "../../../src/conversation/readiness.js";
import type { Show } from "../../../src/player/frame.js";
import type { SelectedElement } from "../../../src/player/visual.js";
import { answerPictureUrl } from "../api";
import { Chip } from "../Chip";
import { Icon } from "../Icon";
import { useLive } from "../live/LiveProvider";
import { clock, RECAP_STATUS, type Label } from "../format";
import { keepFocus } from "../player/focus";
import { useMoment, useShowControls } from "../player/ShowProvider";
import { useShownLayout } from "../player/useShownLayout";
import { AnswerMoments, MomentLink } from "./AnswerText";
import { answerPrepared } from "../player/Answers";
import { useConversation, useQuestions, type AskOutcome } from "./ConversationProvider";
import { useRecaps } from "../recaps/RecapsProvider";
import { subjectOf, type StartedRecap } from "../recaps/started";
import { STATIC_BASE } from "../static/mode";
import { useVoice } from "../voice/VoiceProvider";
import { VoiceProblem } from "../voice/VoiceProblem";
import { PreparedList } from "../player/Prepared";
import { QuestionField } from "./QuestionField";
import "./ask.css";

const QUESTION_STATUS: Record<Question["status"], Label> = {
  waiting: { text: "Waiting", tone: "idle" },
  answering: { text: "Answering", tone: "warn" },
  done: { text: "Answered", tone: "ok" },
  failed: { text: "Failed", tone: "bad" },
};

function pointName(show: Show | null, pointIndex: number): string {
  if (!show) return `Point ${pointIndex + 1}`;
  const place = placeOf(show, pointIndex);
  return place.number === null ? place.title : `${place.number}. ${place.title}`;
}

function noSubscription(): () => void {
  return () => {};
}

function nothing(): null {
  return null;
}

const NO_STARTED: readonly StartedRecap[] = [];

function pointTag(show: Show | null, pointIndex: number): string {
  if (!show) return `Point ${pointIndex + 1}`;
  const place = placeOf(show, pointIndex);
  return place.number === null ? place.title : `${place.number} · ${place.title}`;
}

interface Choices {
  pointIndex: number;
  selected: SelectedElement | null;
  inside: string | null;
}

function useChoices(): Choices {
  const moment = useMoment();
  const controls = useShowControls();
  const pointIndex = moment?.frame.pointIndex ?? -1;
  const selection = controls?.selection ?? null;
  const place = controls?.place ?? null;
  const selected = useSyncExternalStore(selection ? (listener) => selection.subscribe(listener) : noSubscription, selection ? () => selection.at(pointIndex) : nothing);
  const opened = useSyncExternalStore(place ? (listener) => place.subscribe(listener) : noSubscription, place ? () => place.at(pointIndex) : nothing);
  const shown = useShownLayout();
  const seen = Boolean(moment?.frame.scene) && shown === "diagram";
  return { pointIndex, selected: seen ? selected : null, inside: seen ? insideOf(opened) : null };
}

function AskingAt({ inside }: { inside: string | null }) {
  const moment = useMoment();
  const controls = useShowControls();
  if (!moment || !controls) return null;
  return (
    <span data-testid="asking-at">
      Asks at {clock(moment.frame.time)} · {pointName(controls.show, moment.frame.pointIndex)}
      {inside !== null && <span data-testid="asking-inside"> · {inside}</span>}
    </span>
  );
}

function ShowLive() {
  const live = useLive();
  if (!live) return null;
  return (
    <button type="button" className="ask-live" data-testid="answer-show-live" onMouseDown={keepFocus} onClick={live.showLive}>
      <Icon name="external" />
      Show me on the live page
    </button>
  );
}

function Actions({ recapId, actions }: { recapId: string; actions: QuestionAction[] }) {
  if (actions.length === 0) return null;
  return (
    <ol className="ask-actions" aria-label="Done on the live page">
      {actions.map((action, index) => (
        <li key={index} className="ask-action" data-testid="answer-action">
          <span className="ask-action-text">{action.text}</span>
          {action.snapshotFile !== null && (
            <a className="ask-picture" href={answerPictureUrl(recapId, action.snapshotFile)} target="_blank" rel="noreferrer" title="Open the picture">
              <img src={answerPictureUrl(recapId, action.snapshotFile)} alt={`The live page after: ${action.text}`} loading="lazy" data-testid="answer-picture" />
            </a>
          )}
        </li>
      ))}
    </ol>
  );
}

function Status({ question, ahead }: { question: Question; ahead: number }) {
  if (question.status === "waiting") {
    return (
      <p className="ask-state" data-testid="answer-state">
        {ahead === 0 ? "Waiting for recapp to start." : `Waiting for its turn: ${ahead === 1 ? "one question" : `${ahead} questions`} ahead.`}
      </p>
    );
  }
  if (question.status === "answering" && question.answer === "") {
    return (
      <p className="ask-state" data-testid="answer-state">
        <span className="spinner" aria-hidden="true" />
        recapp is thinking…
      </p>
    );
  }
  if (question.status === "failed") {
    return (
      <p className="ask-failure" data-testid="answer-error">
        <span className="strong">The answer failed.</span> {question.error ?? "No reason was given."}
      </p>
    );
  }
  return null;
}

const QuestionCard = memo(function QuestionCard({ question, ahead, show, recapId, latest, onSeek }: { question: Question; ahead: number; show: Show | null; recapId: string; latest: boolean; onSeek: (ms: number) => void }) {
  const duration = show?.timeline.duration ?? 0;
  const where = pointTag(show, question.at.pointIndex);
  return (
    <li className="ask-item" data-testid="question" data-id={question.id} data-status={question.status} aria-busy={question.status === "answering"}>
      <div className="ask-question">
        <div className="ask-meta">
          <span className="ask-who">{question.who ?? "You"}</span>
          <MomentLink time={question.at.time} onSeek={onSeek} className="time-link" testId="question-moment" title={`Go to ${clock(question.at.time)}, where this was asked`}>
            {clock(question.at.time)}
          </MomentLink>
          <span className="ask-point" title={where}>
            {where}
          </span>
          {question.status !== "done" && <Chip label={QUESTION_STATUS[question.status]} testId="question-status" />}
        </div>
        <p className="ask-text" data-testid="question-text">
          {question.text}
        </p>
      </div>
      <div className="ask-answer">
        <span className="ask-who">recapp</span>
        {question.status !== "failed" && <Status question={question} ahead={ahead} />}
        {question.answer !== "" && (
          <p className="ask-answer-text" data-testid="answer" data-streaming={question.status === "answering" || undefined}>
            {question.answer}
          </p>
        )}
        {question.answer !== "" && <AnswerMoments text={question.answer} duration={duration} onSeek={onSeek} />}
        <Actions recapId={recapId} actions={question.actions} />
        {latest && question.actions.length > 0 && <ShowLive />}
        {question.status === "failed" && <Status question={question} ahead={ahead} />}
        {question.status === "failed" && <PreparedList lead="These questions have answers ready:" />}
      </div>
    </li>
  );
});

function StartedCard({ started }: { started: StartedRecap }) {
  const status = useRecaps()?.find(started.id)?.status ?? "preparing";
  const subject = subjectOf(started) ?? "this part";
  return (
    <li className="ask-item" data-testid="started-recap" data-id={started.id} data-status={status}>
      <div className="ask-started">
        <span className="ask-started-text">
          {status === "ready" ? "Made a recap of" : status === "failed" ? "Could not make a recap of" : "Making a recap of"} <span className="strong">{subject}</span>
        </span>
        {status !== "ready" && <Chip label={RECAP_STATUS[status]} testId="started-recap-status" />}
        {status !== "failed" && (
          <a className="control ask-started-open" href={`/r/${encodeURIComponent(started.id)}`} data-testid="started-recap-open" title={status === "ready" ? undefined : "It plays as soon as its first point is ready"}>
            Open
          </a>
        )}
      </div>
    </li>
  );
}

function Empty({ loading }: { loading: boolean }) {
  return (
    <div className="ask-empty" data-testid="ask-empty">
      <h2 className="ask-empty-title">Ask about what you see</h2>
      <p>Stop at any moment and ask. recapp answers from the work the agent did, and times like 0:42 in an answer take the show there.</p>
      <PreparedList lead="Or try one of these:" />
      <p className="muted">{loading ? "Loading earlier questions…" : "The show pauses while you ask, and waits for you to go back to it."}</p>
    </div>
  );
}

function Notices() {
  const value = useConversation();
  const questions = useQuestions();
  if (!value) return null;
  const busy = answering(questions);
  const waiting = questions.filter((question) => question.status === "waiting").length;
  return (
    <>
      {value.denial !== null && (
        <div className="ask-notice ask-denied" data-tone="bad" role="alert" data-testid="ask-denied">
          <p className="strong">{DENIED}</p>
          {value.denial.reason !== null && !value.denial.reason.includes("recapp start") && <p className="muted">RECAPP said: {value.denial.reason}</p>}
          <button type="button" className="control ask-retry" data-testid="ask-retry" onMouseDown={keepFocus} onClick={value.reconnect}>
            Try again
          </button>
        </div>
      )}
      {value.connection === "replaced" && (
        <div className="ask-notice ask-replaced" data-tone="warn" role="status" data-testid="ask-replaced">
          <p>This recap is open in too many tabs, so this one stopped getting answers.</p>
          <button type="button" className="control ask-retry" data-testid="ask-reconnect" onMouseDown={keepFocus} onClick={value.reconnect}>
            Reconnect this tab
          </button>
        </div>
      )}
      {value.connection === "lost" && (
        <p className="ask-notice" data-tone="warn" role="status" data-testid="ask-connection">
          The connection to RECAPP dropped. Reconnecting… Nothing is lost: questions and answers come back once it is.
        </p>
      )}
      {value.readiness.ready && (busy || waiting > 0) && (
        <p className="ask-notice" role="status" data-testid="ask-busy">
          {busy ? "recapp is answering a question." : "A question is waiting to be answered."} A new one waits its turn
          {waiting > 0 ? `, after ${waiting === 1 ? "one more" : `${waiting} more`}` : ""}.
        </p>
      )}
    </>
  );
}

function Announcer() {
  const value = useConversation();
  const [said, setSaid] = useState("");
  const conversation = value?.conversation;

  useEffect(() => {
    if (!conversation) return;
    return conversation.onAnswer((change) => {
      if (change.kind !== "settled") return;
      const question = conversation.find(change.id);
      const about = question ? `"${question.text}"` : "a question";
      setSaid(change.status === "done" ? `The answer to ${about} is ready.` : `The answer to ${about} failed. ${change.error ?? ""}`.trim());
    });
  }, [conversation]);

  return (
    <p className="visually-hidden" role="status" data-testid="ask-announcer">
      {said}
    </p>
  );
}

function useFollowNewest(change: string): { end: RefObject<HTMLDivElement | null>; follow: () => void; unfollow: () => void } {
  const end = useRef<HTMLDivElement>(null);
  const following = useRef(false);

  useEffect(() => {
    const sentinel = end.current;
    if (!sentinel || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        following.current = entry?.isIntersecting ?? false;
      },
      { rootMargin: "0px 0px 96px 0px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const sentinel = end.current;
    const panel = sentinel?.closest<HTMLElement>(".tab-panel");
    if (!sentinel || !panel || typeof IntersectionObserver === "undefined") return;
    let shown = false;
    const observer = new IntersectionObserver(([entry]) => {
      const visible = entry?.isIntersecting ?? false;
      if (visible && !shown && getComputedStyle(panel).overflowY !== "visible") panel.scrollTop = panel.scrollHeight;
      shown = visible;
    });
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);

  const toEnd = useCallback(() => {
    const sentinel = end.current;
    if (sentinel && sentinel.offsetParent !== null) sentinel.scrollIntoView({ block: "end" });
  }, []);

  useLayoutEffect(() => {
    if (following.current) toEnd();
  }, [change, toEnd]);

  const follow = useCallback(() => {
    following.current = true;
    toEnd();
  }, [toEnd]);

  const unfollow = useCallback(() => {
    following.current = false;
  }, []);

  return { end, follow, unfollow };
}

export function AskTab() {
  const value = useConversation();
  const controls = useShowControls();
  const questions = useQuestions();
  const choices = useChoices();
  const family = useRecaps()?.family;
  const started = value?.started ?? NO_STARTED;
  const { end, follow, unfollow } = useFollowNewest(`${questions.map((question) => `${question.status}:${question.answer.length}:${question.actions.length}`).join(",")}|${started.length}`);
  const ask = value?.ask;
  const recap = value?.recap;
  const setPanelTab = useVoice()?.setPanelTab;
  const goOn = value?.goOn;
  const seekTo = value?.seek;
  const seek = useCallback(
    (ms: number) => {
      unfollow();
      seekTo?.(ms);
    },
    [seekTo, unfollow],
  );
  const send = useCallback(
    async (text: string): Promise<AskOutcome> => {
      if (!ask) return { ok: false, status: null, error: "The page is still loading." };
      if (isGoOn(text) && goOn) {
        goOn();
        return { ok: true, id: "" };
      }
      if (answerPrepared(text)) return { ok: true, id: "" };
      const outcome = await ask(text);
      if (outcome.ok) follow();
      return outcome;
    },
    [ask, goOn, follow],
  );
  const startRecap = useCallback(
    async (text: string): Promise<AskOutcome> => {
      if (!recap) return { ok: false, status: null, error: "The page is still loading." };
      const outcome = await recap(text);
      if (outcome.ok) setPanelTab?.("recaps");
      return outcome;
    },
    [recap, setPanelTab],
  );
  if (!value) return null;
  const show = controls?.show ?? null;
  const latestActed = [...questions].reverse().find((question) => question.actions.length > 0)?.id ?? null;
  const disabledReason = value.readiness.ready ? null : value.readiness.reason;
  const selection = controls?.selection ?? null;
  const picked = choices.selected;
  const existing = picked && family?.current.children.find(({ recap }) =>
    recap.status !== "failed" && recap.anchor?.pointIndex === choices.pointIndex && recap.anchor.element?.id === picked.id &&
    recap.asked === `How ${picked.label.replace(/\s+/g, " ").trim()} works, in detail`,
  );
  const subject = picked && selection ? { label: picked.label, remove: () => selection.clear(choices.pointIndex), recapId: existing?.recap.id } : null;

  return (
    <div className="ask" data-testid="ask" data-connection={value.connection}>
      <VoiceProblem />
      {questions.length === 0 && started.length === 0 ? (
        value.denial === null && <Empty loading={value.connection === "connecting"} />
      ) : (
        <ol className="ask-list" data-testid="questions">
          {questions.map((question) => (
            <QuestionCard key={question.id} question={question} ahead={question.status === "waiting" ? aheadOf(questions, question.id) : 0} show={show} recapId={value.recapId} latest={question.id === latestActed} onSeek={seek} />
          ))}
          {started.map((one) => (
            <StartedCard key={one.id} started={one} />
          ))}
        </ol>
      )}
      <div className="ask-dock" data-testid="ask-dock">
        <Notices />
        <QuestionField send={send} recap={STATIC_BASE === null ? startRecap : undefined} begin={value.begin} cancel={value.cancel} disabledReason={disabledReason} subject={subject} context={<AskingAt inside={choices.inside} />} />
      </div>
      <Announcer />
      <div className="ask-end" ref={end} aria-hidden="true" />
    </div>
  );
}
