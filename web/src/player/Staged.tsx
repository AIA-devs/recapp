import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import type { SpokenPart } from "../../../src/ask/types.js";
import { demoDataUrl } from "../../../src/landing/static/paths.js";
import { SHOW_PACE } from "../../../src/presentation.js";
import { STAGED_FILE, STAGED_LOOK_KEY, type StagedQuestion } from "../../../src/staged.js";
import type { SpokenWord } from "../../../src/voice/types.js";
import { RESUME_AFTER_MS } from "../../../src/voice/view.js";
import { useConversation } from "../ask/ConversationProvider";
import { Icon } from "../Icon";
import { STATIC_BASE } from "../static/mode";
import { useVoice } from "../voice/VoiceProvider";
import { answersOf } from "../../../src/player/answers.js";
import { answerPrepared } from "./Answers";
import { keepFocus } from "./focus";
import { fieldOpen, turnHub } from "./turnHub";
import { useReturnPoint, useReturnToShow } from "./ReturnToShow";
import { useMoment, useShowControls } from "./ShowProvider";
import "./staged.css";

const JUMP_MS = 1500;
const REWIND_MS = 400;
const RETURN_MS = 500;
const AFTER_ANSWER_MS = RESUME_AFTER_MS + 300;
const YOU = "You";
const TYPE_MS = 45;
const GO_ON_MS = 700;
const FORWARD_MS = 500;
const FIELD_MS = 9000;
const FIELD_EXAMPLES = 2;
const TRANSCRIBE_MS = 650;
const THINK_MS = 1600;
const LINE_GAP_MS = 550;
const ACT_MS = 2100;
const POINT_MS = 2000;
const STEP_MS = 250;

interface ClockState {
  extras: { at: number; ms: number }[];
  active: { at: number; since: number; ms: number } | null;
}

const clockListeners = new Set<() => void>();
let clockState: ClockState = { extras: [], active: null };

function setClock(next: Partial<ClockState>): void {
  clockState = { ...clockState, ...next };
  turnHub.staged = clockState.active !== null;
  for (const listener of [...clockListeners]) listener();
}

function startClock(at: number, ms: number): void {
  const prior = clockState.active?.at === at ? clockState.active : null;
  const now = performance.now();
  const since = prior?.since ?? now;
  setClock({ active: { at, since, ms: now - since + ms } });
}

function finishClock(): void {
  const active = clockState.active;
  if (!active) return;
  const taken = performance.now() - active.since;
  setClock({ extras: clockState.extras.map((extra) => (extra.at === active.at ? { ...extra, ms: taken } : extra)), active: null });
}

function cancelClock(): void {
  if (clockState.active) setClock({ active: null });
}

function subscribeClock(listener: () => void): () => void {
  clockListeners.add(listener);
  return () => {
    clockListeners.delete(listener);
  };
}

export function useStagedActive(): boolean {
  return useSyncExternalStore(subscribeClock, () => clockState.active !== null);
}

export function useStagedTime(): (time: number) => number {
  const state = useSyncExternalStore(subscribeClock, () => clockState);
  return (time: number) => time + state.extras.reduce((sum, extra) => (extra.at < time - 1 ? sum + extra.ms : sum), 0);
}

export function useStagedClock(time: number, duration: number): { time: number; duration: number } {
  const state = useSyncExternalStore(subscribeClock, () => clockState);
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (!state.active) return;
    const timer = setInterval(() => setNow(performance.now()), 250);
    return () => clearInterval(timer);
  }, [state.active]);
  const before = state.extras.reduce((sum, extra) => (extra.at < time - 1 && extra.at !== state.active?.at ? sum + extra.ms : sum), 0);
  const active = state.active ? Math.max(0, now - state.active.since) : 0;
  const total = state.extras.reduce((sum, extra) => sum + extra.ms, 0);
  const shown = time + before + active;
  return { time: shown, duration: Math.max(duration + total, shown) };
}

interface Lines {
  viewer: Map<string, SpokenPart>;
  agent: Map<string, SpokenPart>;
}

function estimateMs(question: StagedQuestion, lines: Lines): number {
  const asked = question.chip ? 0 : question.typed ? question.text.length * TYPE_MS + 450 : (lines.viewer.get(question.text)?.durationMs ?? question.text.length * 60) / SHOW_PACE + TRANSCRIBE_MS;
  const steps = question.answer.reduce((sum, step) => {
    switch (step.kind) {
      case "say":
        return sum + (lines.agent.get(step.text)?.durationMs ?? step.text.length * 60) / SHOW_PACE + LINE_GAP_MS;
      case "do":
        return sum + ACT_MS;
      case "point":
        return sum + POINT_MS;
      case "wait":
        return sum + step.ms;
      default:
        return sum + STEP_MS;
    }
  }, 0);
  return asked + THINK_MS + steps + GO_ON_MS;
}

interface Cue {
  key: string;
  at: number;
  end: number;
  floor: number;
  question: StagedQuestion | null;
  chips: StagedQuestion[];
}

interface Offer {
  key: string;
  chips: StagedQuestion[];
  waitMs: number;
  askFor: StagedQuestion | null;
  since: number;
}

function clipsFrom(body: unknown, side: "viewer" | "agent"): Map<string, SpokenPart> {
  const clips = new Map<string, SpokenPart>();
  const listed = (body as Record<string, unknown> | null)?.[side];
  for (const line of Array.isArray(listed) ? (listed as Partial<SpokenPart>[]) : []) {
    if (typeof line?.text !== "string" || typeof line.file !== "string") continue;
    const words = Array.isArray(line.words) ? (line.words as SpokenWord[]) : [];
    clips.set(line.text, { file: line.file, durationMs: typeof line.durationMs === "number" ? line.durationMs : 0, text: line.text, ...(words.length > 0 ? { words } : {}) });
  }
  return clips;
}

function chipsWait(chips: readonly StagedQuestion[]): number {
  return Math.max(...chips.map((chip) => chip.wait));
}

function setLook(look: string | null): void {
  try {
    if (look === null) window.localStorage.removeItem(STAGED_LOOK_KEY);
    else window.localStorage.setItem(STAGED_LOOK_KEY, look);
  } catch {
    return;
  }
}

function changesLook(question: StagedQuestion | null): boolean {
  return question?.answer.some((step) => step.kind === "apply") ?? false;
}

export function StagedViewer({ hidden = false }: { hidden?: boolean }) {
  const controls = useShowControls();
  const voice = useVoice();
  const conversation = useConversation();
  const back = useReturnToShow();
  const point = useReturnPoint();
  const player = controls?.player ?? null;
  const show = controls?.show ?? null;
  const engine = voice?.engine ?? null;
  const recapId = controls?.recapId ?? "";
  const [lines, setLines] = useState<Lines>(() => ({ viewer: new Map(), agent: new Map() }));
  const clips = lines.viewer;
  const moment = useMoment();
  const [typed, setTyped] = useState("");
  const [offer, setOffer] = useState<Offer | null>(null);
  const [asking, setAskingState] = useState<StagedQuestion | null>(null);
  const askingRef = useRef<StagedQuestion | null>(null);
  const setAsking = (question: StagedQuestion | null) => {
    askingRef.current = question;
    setAskingState(question);
  };
  const used = useRef(new Set<string>());

  const cues = useMemo<Cue[]>(() => {
    if (!show) return [];
    const found: Cue[] = [];
    show.timeline.segments.forEach((segment, index) => {
      const end = show.timeline.segments[index + 1]?.start ?? segment.end;
      const beat = show.points[segment.pointIndex]?.beats[segment.beatIndex];
      if (!beat) return;
      const floor = show.timeline.points[segment.pointIndex]?.start ?? 0;
      const key = `${segment.pointIndex}.${segment.beatIndex}`;
      if (beat.viewer) found.push({ key: `${key}.viewer`, at: Math.min(segment.end - 120, segment.start + beat.viewer.after), end, floor, question: beat.viewer, chips: [] });
      if (beat.offers && beat.offers.length > 0) found.push({ key: `${key}.chips`, at: Math.max(segment.start, segment.end - 120), end, floor, question: null, chips: beat.offers });
    });
    return found;
  }, [show]);

  useEffect(() => {
    setClock({ extras: cues.map((cue) => ({ at: cue.at, ms: cue.question ? estimateMs(cue.question, lines) + (cue.question.chip ? cue.question.wait : 0) : chipsWait(cue.chips) })), active: null });
    return () => setClock({ extras: [], active: null });
  }, [cues, lines]);

  const returnedAt = useRef(0);
  useEffect(() => {
    if (!point) return;
    return point.subscribe(() => {
      if (point.get() === null) returnedAt.current = performance.now();
      if (point.get() !== null || askingRef.current === null || !engine) return;
      setAsking(null);
      setFinished(null);
      cancelClock();
      engine.staged.cancel();
      engine.dispatch({ type: "goingOn" });
      if (player && player.getState().status === "paused") player.play();
    });
  }, [point, engine, player]);

  useEffect(() => {
    setLook(null);
    if (STATIC_BASE === null || !recapId || cues.length === 0) return;
    let gone = false;
    fetch(demoDataUrl(STATIC_BASE, recapId, STAGED_FILE), { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => {
        if (!gone) setLines({ viewer: clipsFrom(body, "viewer"), agent: clipsFrom(body, "agent") });
      })
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [recapId, cues.length]);

  const resumeEnd = useRef<number | null>(null);
  const activeAt = useRef<number | null>(null);
  const ask = useRef<(question: StagedQuestion, who: string, end?: number) => void>(() => {});
  ask.current = (question, who, end) => {
    if (!engine) return;
    if (end !== undefined) resumeEnd.current = end;
    setOffer(null);
    used.current.add(question.text);
    setAsking(question);
    if (activeAt.current !== null) startClock(activeAt.current, estimateMs(question, lines));
    const spoken = !question.typed && who !== YOU;
    engine.staged.start(question.text, who, spoken ? (clips.get(question.text) ?? null) : null, !spoken, question.typed && !question.chip ? TYPE_MS : 0);
  };

  const fire = useRef<(cue: Cue) => void>(() => {});
  fire.current = (cue) => {
    if (!player || !engine) return;
    const phase = engine.getState().phase;
    if (phase !== "idle" && phase !== "answered") return;
    resumeEnd.current = cue.end;
    activeAt.current = cue.at;
    if (cue.question && !cue.question.chip) return ask.current(cue.question, cue.question.who);
    const chips = cue.question ? [cue.question] : cue.chips.filter((chip) => !used.current.has(chip.text));
    if (chips.length === 0) return;
    player.pause();
    const waitMs = cue.question ? cue.question.wait : chipsWait(cue.chips);
    startClock(cue.at, waitMs);
    setOffer({ key: cue.key, chips, waitMs, askFor: cue.question, since: performance.now() });
  };

  useEffect(() => {
    if (!player || cues.length === 0) return;
    let last = player.getState().time;
    const done = new Set<string>();
    const check = () => {
      const { time, status } = player.getState();
      const before = last;
      last = time;
      const rewound = time < before - REWIND_MS && performance.now() - returnedAt.current > RETURN_MS;
      for (const cue of cues) {
        if (time < cue.floor || (rewound && time < cue.at)) {
          if (done.delete(cue.key) && changesLook(cue.question)) setLook(null);
          if (cue.chips.length > 0) for (const chip of cue.chips) used.current.delete(chip.text);
          continue;
        }
        if (status !== "playing" || done.has(cue.key)) continue;
        if (before < cue.at && time >= cue.at && time - before < JUMP_MS) {
          done.add(cue.key);
          fire.current(cue);
        }
      }
    };
    return player.subscribe(check);
  }, [player, cues]);

  useEffect(() => {
    if (!player || !offer) return;
    return player.subscribe(() => {
      if (player.getState().status !== "playing") return;
      setOffer(null);
      finishClock();
    });
  }, [player, offer]);

  useEffect(() => {
    if (!offer) return;
    const timer = setTimeout(() => {
      if (offer.askFor) return ask.current(offer.askFor, offer.askFor.who);
      setOffer(null);
      finishClock();
      conversation?.goOn();
      if (player && player.getState().status !== "playing") player.play();
    }, offer.waitMs);
    return () => clearTimeout(timer);
  }, [offer, conversation, player]);

  const questionId = voice?.state.questionId ?? null;
  const phase = voice?.state.phase ?? "idle";
  const questions = conversation?.conversation;
  const [finished, setFinished] = useState<string | null>(null);
  useEffect(() => {
    if (!questions || asking === null || questionId === null) return;
    const check = () => {
      const question = questions.getQuestions().find((candidate) => candidate.id === questionId);
      if (question && question.text.trim() === asking.text.trim() && (question.status === "done" || question.status === "failed")) setFinished(questionId);
    };
    check();
    return questions.subscribe(check);
  }, [questions, asking, questionId]);

  const chipsCue = useRef<Cue | null>(null);
  chipsCue.current = cues.find((cue) => cue.chips.length > 0 && cue.chips.some((chip) => chip.text === asking?.text)) ?? null;

  useEffect(() => {
    if (finished === null || finished !== questionId || (phase !== "idle" && phase !== "answered")) return;
    if (asking?.goOn && point && point.get() !== null) {
      const timer = setTimeout(() => {
        const at = point.get();
        setFinished(null);
        setAsking(null);
        finishClock();
        voice?.engine?.dispatch({ type: "goingOn" });
        if (at === null || !player) return;
        point.forget();
        if (player.getState().time > at + FORWARD_MS) player.play();
        else player.playFrom(Math.max(at, resumeEnd.current ?? at));
      }, GO_ON_MS);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => {
      setFinished(null);
      setAsking(null);
      if (!player || player.getState().status === "playing") return;
      const cue = chipsCue.current;
      const left = cue ? cue.chips.filter((chip) => !used.current.has(chip.text)) : [];
      if (cue && left.length > 0) {
        const waitMs = chipsWait(cue.chips);
        startClock(cue.at, waitMs);
        setOffer({ key: cue.key, chips: left, waitMs, askFor: null, since: performance.now() });
        return;
      }
      finishClock();
      conversation?.goOn();
      if (player.getState().status !== "playing" && back?.at == null) player.play();
    }, AFTER_ANSWER_MS);
    return () => clearTimeout(timer);
  }, [finished, questionId, phase, player, conversation, back?.at, asking, point, voice?.engine]);

  const tap = conversation?.tap;
  const panel = useRef(voice);
  panel.current = voice;
  useEffect(() => {
    if (!tap) return;
    return tap({
      events: ["staged"],
      onOpen: () => {},
      onMessage: (_event, data) => {
        let parsed: { panel?: unknown; look?: unknown } | null = null;
        try {
          parsed = JSON.parse(data) as { panel?: unknown; look?: unknown };
        } catch {
          return;
        }
        if (typeof parsed?.look === "string") setLook(parsed.look);
        if (parsed && "panel" in parsed) {
          const now = panel.current;
          if (parsed.panel === null) now?.setPanelOpen(false);
          else if (typeof parsed.panel === "string") now?.openPanel(parsed.panel);
        }
      },
    });
  }, [tap]);

  const beat = moment && show ? show.points[moment.frame.pointIndex]?.beats[moment.frame.beatIndex] : undefined;
  const fieldCue = useMemo(() => {
    if (!show) return null;
    const segment = show.timeline.segments.find((candidate) => show.points[candidate.pointIndex]?.beats[candidate.beatIndex]?.field);
    const lead = segment ? show.points[segment.pointIndex]?.beats[segment.beatIndex]?.field : undefined;
    return segment && lead ? { start: segment.start, until: segment.end + FIELD_MS, lead } : null;
  }, [show]);
  const time = moment?.state.time ?? 0;
  const fieldShown = !offer && asking === null && fieldCue !== null && (beat?.field !== undefined || (time >= fieldCue.start && time < fieldCue.until && phase === "idle"));
  const sendTyped = (event: FormEvent) => {
    event.preventDefault();
    const text = typed.trim();
    if (!text || !conversation) return;
    setTyped("");
    if (turnHub.armed === null && answerPrepared(text)) return;
    voice?.openPanel("ask");
    void conversation.ask(text);
  };
  const field = (
    <form className="staged-field" onSubmit={sendTyped} data-testid="staged-field">
      <input className="staged-field-input" value={typed} onChange={(event) => setTyped(event.target.value)} placeholder="Type a question for recapp…" aria-label="Type a question" onFocus={() => conversation?.begin()} />
      <span className="staged-field-or">or tap the mic</span>
      <span className="staged-field-arrow" aria-hidden="true">↘</span>
    </form>
  );
  const examples = show ? answersOf(show.points).filter((answer) => !answer.chapter).slice(0, FIELD_EXAMPLES) : [];
  const fieldOn = !offer && fieldShown && !hidden;
  useEffect(() => {
    fieldOpen.set(fieldOn);
    return () => fieldOpen.set(false);
  }, [fieldOn]);
  const guest = asking !== null && !asking.chip && voice?.stagedWho ? asking.who : null;
  if (!offer) {
    if (guest !== null) {
      return (
        <div className="staged-guest" data-testid="staged-guest" role="status">
          <strong>{guest}</strong> is a recorded viewer, here as an example. You can ask the same way.
        </div>
      );
    }
    if (!fieldOn) return null;
    return (
      <div className="staged-turn" data-testid="staged-turn">
        <span className="staged-offer-lead">{fieldCue?.lead}</span>
        {examples.length > 0 && (
          <div className="staged-examples">
            {examples.map((answer) => (
              <button key={answer.pointIndex} type="button" className="staged-chip" data-testid="staged-example" onMouseDown={keepFocus} onClick={() => answerPrepared(answer.ask)}>
                <span>{answer.ask}</span>
              </button>
            ))}
          </div>
        )}
        {field}
      </div>
    );
  }
  const single = offer.askFor !== null;
  return (
    <div className="staged-offer" data-testid="staged-offer" data-single={single || undefined} key={offer.key + offer.since}>
      <span className="staged-offer-lead">{single ? "Ask this, or it gets asked for you" : "Your turn: ask anything with the mic, or tap a question"}</span>
      <div className="staged-offer-chips">
        {offer.chips.map((chip) => (
          <button key={chip.text} type="button" className="staged-chip" data-testid="staged-chip" onMouseDown={keepFocus} onClick={() => ask.current(chip, YOU)}>
            <Icon name="mic" />
            <span>{chip.text}</span>
          </button>
        ))}
      </div>
      {!single && field}
      <span className="staged-offer-clock" aria-hidden="true" style={{ animationDuration: `${offer.waitMs}ms` }} />
    </div>
  );
}
