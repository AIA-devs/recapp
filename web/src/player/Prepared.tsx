import { useEffect, useSyncExternalStore } from "react";
import type { SpokenPart } from "../../../src/ask/types.js";
import { answersOf } from "../../../src/player/answers.js";
import { preparedOf } from "../../../src/player/cues.js";
import type { Prepared } from "../../../src/presentation.js";
import { recordingUrl, voiceUrl } from "../api";
import { useChanges } from "../changes/ChangesProvider";
import { getSound, loudness, paced } from "../voice/sound";
import { useVoice } from "../voice/VoiceProvider";
import { answerPrepared } from "./Answers";
import { keepFocus } from "./focus";
import { useShowControls } from "./ShowProvider";
import "./cues.css";

const HOLD_MS = 1800;
const MS_PER_CHARACTER = 60;

interface Answered {
  question: string;
  answer: string;
}

let answered: Answered | null = null;
let audio: HTMLAudioElement | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
const listeners = new Set<() => void>();
const lines = new Map<string, Promise<Map<string, SpokenPart>>>();

function publish(next: Answered | null): void {
  answered = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function current(): Answered | null {
  return answered;
}

export function stopAnswer(): void {
  if (timer) clearTimeout(timer);
  timer = null;
  audio?.pause();
  audio = null;
  if (answered) publish(null);
}

function recorded(recapId: string): Promise<Map<string, SpokenPart>> {
  let found = lines.get(recapId);
  if (!found) {
    found = fetch(`${voiceUrl(recapId)}/guide`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { lines?: SpokenPart[] } | null) => new Map((body?.lines ?? []).filter((line) => typeof line?.text === "string" && typeof line.file === "string").map((line) => [line.text, line] as const)))
      .catch(() => new Map<string, SpokenPart>());
    lines.set(recapId, found);
  }
  return found;
}

function answer(recapId: string, item: Prepared): void {
  stopAnswer();
  publish({ question: item.question, answer: item.answer });
  const hideIn = (ms: number) => {
    timer = setTimeout(stopAnswer, ms);
  };
  hideIn(item.answer.length * MS_PER_CHARACTER + HOLD_MS);
  void recorded(recapId).then((known) => {
    const line = known.get(item.answer);
    if (!line || answered?.answer !== item.answer || loudness(getSound()) <= 0) return;
    const played = paced(new Audio(recordingUrl(recapId, line.file)));
    played.volume = loudness(getSound());
    audio = played;
    if (timer) clearTimeout(timer);
    hideIn(Math.max(line.durationMs, 0) + HOLD_MS);
    void played.play().catch(() => {});
  });
}

export function usePrepared(): { items: Prepared[]; ask: (item: Prepared) => void } {
  const controls = useShowControls();
  const voice = useVoice();
  const changes = useChanges();
  const items = controls ? preparedOf(controls.show.points) : [];
  const ask = (item: Prepared) => {
    if (!controls) return;
    if (item.play) {
      stopAnswer();
      const segment = controls.show.timeline.segments.find((candidate) => candidate.pointIndex === item.play?.point && candidate.beatIndex === item.play?.beat);
      if (segment) controls.player.playFrom(segment.start);
      return;
    }
    controls.player.pause();
    if (item.change && changes) {
      void changes.add(item.question);
      voice?.openPanel("changes");
    }
    answer(controls.recapId, item);
  };
  return { items, ask };
}

export function PreparedList({ lead = null }: { lead?: string | null }) {
  const { items, ask } = usePrepared();
  const controls = useShowControls();
  const answers = controls ? answersOf(controls.show.points) : [];
  if (items.length === 0 && answers.length === 0) return null;
  return (
    <div className="prepared" data-testid="prepared">
      {lead && <p className="prepared-lead">{lead}</p>}
      <div className="prepared-list">
        {items.map((item) => (
          <button key={item.question} type="button" className="prepared-question" data-testid="prepared-question" onMouseDown={keepFocus} onClick={() => ask(item)}>
            {item.question}
          </button>
        ))}
        {answers.map((answer) => (
          <button key={answer.pointIndex} type="button" className="prepared-question" data-testid="prepared-question" onMouseDown={keepFocus} onClick={() => answerPrepared(answer.ask)}>
            {answer.ask}
          </button>
        ))}
      </div>
    </div>
  );
}

export function PreparedStage({ paused, hidden }: { paused: boolean; hidden: boolean }) {
  const controls = useShowControls();
  const shown = useSyncExternalStore(subscribe, current);
  useEffect(() => {
    if (!paused) stopAnswer();
  }, [paused]);
  if (hidden) return null;
  if (shown) {
    return (
      <div className="stage-answer" data-testid="prepared-answer">
        <div className="stage-question">
          <span className="stage-question-who">You asked</span>
          <span className="stage-question-text">{shown.question}</span>
        </div>
        <div className="stage-reply">
          <span className="stage-question-who">recapp</span>
          <span className="stage-reply-text">{shown.answer}</span>
        </div>
      </div>
    );
  }
  if (!paused || preparedOf(controls?.show.points ?? []).length === 0) return null;
  return (
    <div className="stage-prepared">
      <PreparedList lead="Ask recapp, or type your own:" />
    </div>
  );
}
