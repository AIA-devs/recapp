import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import "./answers.css";
import { answersOf, matchAnswer, type Answer, type DockMode } from "../../../src/player/answers.js";
import type { PlayerController } from "../../../src/player/controller.js";
import type { Show } from "../../../src/player/frame.js";
import { noticeEnded } from "./embed";
import { Icon } from "../Icon";
import { useLive } from "../live/LiveProvider";
import { useVoice } from "../voice/VoiceProvider";
import { keepFocus } from "./focus";
import { useReturnPoint } from "./ReturnToShow";
import { useShowControls } from "./ShowProvider";
import { waitAt, waitSpots } from "../../../src/player/wait.js";
import { useConversation } from "../ask/ConversationProvider";

const DOCK_CHIPS = 7;
const PRESSED_MS = 6000;

function docked(answers: readonly Answer[], asking: string | null): Answer[] {
  const shown = answers.slice(0, DOCK_CHIPS);
  const current = asking === null ? undefined : answers.find((answer) => answer.ask === asking);
  if (!current || shown.includes(current)) return shown;
  return [...shown.slice(0, DOCK_CHIPS - 1), current];
}

let prepared: ((text: string) => boolean) | null = null;

export function answerPrepared(text: string): boolean {
  return prepared?.(text) ?? false;
}

export function offerPrepared(handler: (text: string) => boolean): () => void {
  prepared = handler;
  return () => {
    if (prepared === handler) prepared = null;
  };
}

export function useAnswer(): (answer: Answer) => void {
  const controls = useShowControls();
  const point = useReturnPoint();
  const voice = useVoice();
  return useCallback(
    (answer: Answer) => {
      if (!controls) return;
      voice?.guide?.cancel();
      voice?.bridge?.cancel();
      voice?.setPanelOpen(false);
      controls.pointer.clear();
      controls.stage.set(null);
      const state = controls.player.getState();
      const stopped = state.status === "paused" && waitAt(waitSpots(controls.show), state.time)?.wait.ask === true;
      const going = state.status === "playing" || stopped || (point?.get() ?? null) !== null;
      point?.forget();
      if (answer.chapter) controls.player.playPoint(answer.pointIndex);
      else controls.player.answer(answer.pointIndex, { wait: answer.then === "wait", ...(answer.then === "install" ? { resume: false } : state.answering === undefined && state.status !== "ended" ? { resume: going } : {}) });
    },
    [controls, point, voice],
  );
}

export function useLeaveAnswer(): () => void {
  const controls = useShowControls();
  const point = useReturnPoint();
  const live = useLive();
  return useCallback(() => {
    if (!controls) return;
    point?.forget();
    if (live?.view === "live") live.showSnapshots();
    controls.player.leaveAnswer(true);
  }, [controls, point, live]);
}

export function useAnswers(show: Show | null | undefined, player: PlayerController | null, embed: boolean): { answers: Answer[]; pick: (answer: Answer) => void } {
  const answers = useMemo(() => (show ? answersOf(show.points) : []), [show]);
  const pick = useAnswer();
  useEffect(() => {
    if (answers.length === 0) return;
    return offerPrepared((text) => {
      const found = matchAnswer(text, answers);
      if (found) pick(found);
      return found !== null;
    });
  }, [answers, pick]);
  useEffect(() => {
    if (!player) return;
    return player.onAnswered((pointIndex) => {
      if (answers.find((answer) => answer.pointIndex === pointIndex)?.then === "install") noticeEnded(embed);
    });
  }, [player, answers, embed]);
  return { answers, pick };
}

export function AskChips({
  answers,
  onPick,
  onOwn,
  onInstall,
  typed = false,
  asking = null,
  label = "Ask recapp",
}: {
  typed?: boolean;
  answers: readonly Answer[];
  onPick: (answer: Answer) => void;
  onOwn?: () => void;
  onInstall?: () => void;
  asking?: string | null;
  label?: string;
}) {
  const conversation = useConversation();
  const voice = useVoice();
  const [pressed, setPressed] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  useEffect(() => {
    if (pressed === null) return;
    const timer = setTimeout(() => setPressed(null), PRESSED_MS);
    return () => clearTimeout(timer);
  }, [pressed]);
  const send = (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const text = draft.trim();
    if (text === "") return;
    setDraft("");
    if (answerPrepared(text)) return;
    voice?.openPanel("ask");
    void conversation?.ask(text);
  };
  return (
    <div className="about-offer" data-testid="about-chips">
      <span className="about-label">{label}</span>
      <div className="about-chips">
        {answers.map((answer) => (
          <button
            key={answer.pointIndex}
            type="button"
            className="about-chip"
            data-testid="about-chip"
            data-asking={asking === answer.ask || pressed === answer.ask || undefined}
            onMouseDown={keepFocus}
            onClick={(event) => {
              event.stopPropagation();
              setPressed(answer.ask);
              onPick(answer);
            }}
          >
            {answer.ask}
          </button>
        ))}
        {onOwn && (
          <button
            type="button"
            className="about-chip about-chip-own"
            data-testid="about-own"
            onMouseDown={keepFocus}
            onClick={(event) => {
              event.stopPropagation();
              onOwn();
            }}
          >
            <Icon name="mic" />
            Ask your own
          </button>
        )}
        {typed && (
          <form className="about-type" data-testid="about-type" onSubmit={send} onClick={(event) => event.stopPropagation()}>
            <input className="about-type-input" data-testid="about-type-input" value={draft} placeholder="Type a question" aria-label="Type a question" onChange={(event) => setDraft(event.target.value)} />
            <button type="submit" className="about-chip" disabled={draft.trim() === ""}>
              Ask
            </button>
          </form>
        )}
        {onInstall && (
          <button
            type="button"
            className="about-chip about-chip-go"
            data-testid="about-install"
            onMouseDown={keepFocus}
            onClick={(event) => {
              event.stopPropagation();
              onInstall();
            }}
          >
            Install recapp
          </button>
        )}
      </div>
    </div>
  );
}

export function AskDock({
  mode,
  answers,
  question,
  asking,
  onPick,
  onOwn,
  onBack,
  backLabel = "Back to the show",
}: {
  backLabel?: string;
  mode: DockMode;
  answers: readonly Answer[];
  question: string | null;
  asking: string | null;
  onPick: (answer: Answer) => void;
  onOwn: () => void;
  onBack: () => void;
}) {
  if (mode === "hidden" || answers.length === 0) return null;
  if (mode === "offer") {
    return (
      <div className="about-dock" data-testid="about-dock" data-mode={mode}>
        <AskChips answers={docked(answers, asking)} onPick={onPick} onOwn={onOwn} asking={asking} />
      </div>
    );
  }
  return (
    <div className="about-dock" data-testid="about-dock" data-mode={mode}>
      <div className="about-answering">
        <span className="about-label">You asked</span>
        <span className="about-chip" data-asking>
          {question ?? ""}
        </span>
        <button type="button" className={`button about-back${mode === "held" ? " button-primary" : ""}`} data-testid="about-back" onMouseDown={keepFocus} onClick={onBack}>
          <Icon name="play" />
          {backLabel}
        </button>
      </div>
    </div>
  );
}
