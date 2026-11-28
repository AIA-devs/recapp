import { createContext, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Question, SpokenPart } from "../../../src/ask/types.js";
import type { RecapView } from "../../../src/recap.js";
import { tokensOf, wordsSpoken } from "../../../src/player/words.js";
import type { SpokenWord } from "../../../src/voice/types.js";
import { endsHold, startsHold } from "../../../src/voice/keys.js";
import { ACTIVITY_LABELS, initialVoice, type ActivityKind, type VoiceState } from "../../../src/voice/view.js";
import { useConversation, type ConversationValue } from "../ask/ConversationProvider";
import { useLive, type LiveControls } from "../live/LiveProvider";
import { useReturnPoint } from "../player/ReturnToShow";
import { useShowControls } from "../player/ShowProvider";
import { VoiceEngine, type VoiceDeps } from "./engine";
import { useSound } from "./sound";

interface Stored {
  handsFree: boolean;
  muted: boolean;
}

export interface VoiceValue {
  engine: VoiceEngine | null;
  state: VoiceState;
  spoken: readonly string[];
  saying: string | null;
  activity: ActivityKind | null;
  noted: string | null;
  hint: string | null;
  panelOpen: boolean;
  panelTab: string | null;
  railSlot: HTMLElement | null;
  setRailSlot(slot: HTMLElement | null): void;
  setPanelOpen(open: boolean): void;
  openPanel(tab: string): void;
  setPanelTab(tab: string): void;
  setHandsFree(on: boolean): void;
  setMuted(on: boolean): void;
  hold(): void;
  release(): void;
}

const STORAGE_KEY = "recapp.voice";
const TEXT_FIELDS = /^(INPUT|TEXTAREA|SELECT)$/;
const NOTHING_SPOKEN: readonly string[] = [];
const NO_WORDS: readonly SpokenWord[] = [];
const VoiceContext = createContext<VoiceValue | null>(null);

export function useVoice(): VoiceValue | null {
  return useContext(VoiceContext);
}

export interface SaidWords {
  words: string[];
  spoken: number | null;
}

export function useSaidWords(): SaidWords | null {
  const voice = useVoice();
  const engine = voice?.engine ?? null;
  const saying = voice?.saying ?? null;
  const timed = useSyncExternalStore(engine?.subscribe ?? noSubscription, engine?.getSayingWords ?? (() => NO_WORDS));
  const tokens = useMemo(() => (saying === null || timed.length === 0 ? null : tokensOf(saying)), [saying, timed]);
  const [spoken, setSpoken] = useState<number | null>(null);

  useEffect(() => {
    if (!engine || saying === null || tokens === null) {
      setSpoken(null);
      return;
    }
    let frame = 0;
    const tick = () => {
      const elapsed = engine.elapsedMs();
      setSpoken(elapsed === null ? tokens.length : wordsSpoken(saying, timed, elapsed));
      if (elapsed !== null) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [engine, saying, timed, tokens]);

  return useMemo(() => (tokens === null ? null : { words: tokens, spoken }), [tokens, spoken]);
}

function stored(): Stored {
  const fallback: Stored = { handsFree: true, muted: false };
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "{}") as Partial<Stored>;
    return { handsFree: parsed.handsFree !== false, muted: parsed.muted === true };
  } catch {
    return fallback;
  }
}

function store(next: Stored): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    return;
  }
}

function typing(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || TEXT_FIELDS.test(target.tagName));
}

function speechPart(data: string): { id: string; index: number; part: SpokenPart } | null {
  try {
    const parsed = JSON.parse(data) as { id?: unknown; index?: unknown; file?: unknown; durationMs?: unknown; text?: unknown; words?: unknown };
    if (typeof parsed.id !== "string" || typeof parsed.index !== "number" || typeof parsed.file !== "string") return null;
    const words = Array.isArray(parsed.words) ? parsed.words.filter((word): word is SpokenWord => typeof word?.text === "string" && typeof word.startMs === "number" && typeof word.endMs === "number") : [];
    const part: SpokenPart = { file: parsed.file, durationMs: typeof parsed.durationMs === "number" ? parsed.durationMs : 0, text: typeof parsed.text === "string" ? parsed.text : "" };
    return { id: parsed.id, index: parsed.index, part: words.length > 0 ? { ...part, words } : part };
  } catch {
    return null;
  }
}

function activityFrom(data: string): { id: string; kind: ActivityKind } | null {
  try {
    const parsed = JSON.parse(data) as { id?: unknown; kind?: unknown };
    if (typeof parsed.id !== "string" || typeof parsed.kind !== "string" || !(parsed.kind in ACTIVITY_LABELS)) return null;
    return { id: parsed.id, kind: parsed.kind as ActivityKind };
  } catch {
    return null;
  }
}

function changeFrom(data: string): { id: string; text: string; questionId: string | null; status: string; removed?: boolean } | null {
  try {
    const parsed = JSON.parse(data) as { id?: unknown; text?: unknown; questionId?: unknown; status?: unknown; removed?: unknown };
    if (typeof parsed.id !== "string" || typeof parsed.text !== "string" || typeof parsed.status !== "string") return null;
    return { id: parsed.id, text: parsed.text, questionId: typeof parsed.questionId === "string" ? parsed.questionId : null, status: parsed.status, removed: parsed.removed === true };
  } catch {
    return null;
  }
}

function noSubscription(): () => void {
  return () => {};
}

export function VoiceProvider({ recap, children }: { recap: RecapView; children: ReactNode }) {
  const conversation = useConversation();
  const controls = useShowControls();
  const live = useLive();
  const point = useReturnPoint();
  const sound = useSound();
  const [preferences] = useState(stored);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<string | null>(null);
  const [railSlot, setRailSlot] = useState<HTMLElement | null>(null);
  const [engine, setEngine] = useState<VoiceEngine | null>(null);
  const idle = useMemo(() => initialVoice(preferences), [preferences]);

  const conversationRef = useRef<ConversationValue | null>(conversation);
  conversationRef.current = conversation;
  const liveRef = useRef<LiveControls | null>(live);
  liveRef.current = live;
  const pointRef = useRef(point);
  pointRef.current = point;
  const playerRef = useRef(controls?.player ?? null);
  playerRef.current = controls?.player ?? null;

  const recapId = recap.id;
  const narrated = (recap.narration?.clips.length ?? 0) > 0;
  const ready = conversation?.readiness.ready === true;

  useEffect(() => {
    if (!ready) {
      setEngine(null);
      return;
    }
    const taking = () => liveRef.current?.view === "live" || liveRef.current?.view === "going";
    const deps: VoiceDeps = {
      recapId,
      narrated,
      mark: () => conversationRef.current?.mark() ?? null,
      leave: (at) => conversationRef.current?.leave(at) ?? null,
      ask: async (text, at) => {
        const value = conversationRef.current;
        if (!value) return { ok: false, error: "The page is still loading." };
        return value.ask(text, { spoken: true, at });
      },
      find: (id) => conversationRef.current?.conversation.find(id) ?? null,
      showPlaying: () => playerRef.current?.getState().status === "playing",
      back: (exact: boolean) => {
        const back = pointRef.current;
        if (!back || back.get() === null || taking() || document.hidden) return;
        back.back(exact);
      },
      acted: (question: Question) => question.actions.length > 0 || taking(),
    };
    const created = new VoiceEngine(deps, { handsFree: stored().handsFree, muted: stored().muted });
    setEngine(created);
    void created.start();
    return () => created.destroy();
  }, [recapId, narrated, ready]);

  const state = useSyncExternalStore(engine?.subscribe ?? noSubscription, engine?.getState ?? (() => idle));
  const spoken = useSyncExternalStore(engine?.subscribe ?? noSubscription, engine?.getSpoken ?? (() => NOTHING_SPOKEN));
  const saying = useSyncExternalStore(engine?.subscribe ?? noSubscription, engine?.getSaying ?? (() => null));
  const activity = useSyncExternalStore(engine?.subscribe ?? noSubscription, engine?.getActivity ?? (() => null));
  const noted = useSyncExternalStore(engine?.subscribe ?? noSubscription, engine?.getNoted ?? (() => null));
  const hint = useSyncExternalStore(engine?.subscribe ?? noSubscription, engine?.getHint ?? (() => null));

  const tap = conversation?.tap;
  const questions = conversation?.conversation;
  useEffect(() => {
    if (!engine || !tap || !questions) return;
    const untap = tap({
      events: ["speech", "player", "activity", "change"],
      onOpen: () => {},
      onMessage: (event, data) => {
        if (event === "player") return engine.onPointer();
        if (event === "activity") {
          const activity = activityFrom(data);
          if (activity) engine.onActivity(activity.id, activity.kind);
          return;
        }
        if (event === "change") {
          const change = changeFrom(data);
          if (change) engine.onChange(change);
          return;
        }
        const found = speechPart(data);
        if (found) engine.onSpeech(found.id, found.index, found.part);
      },
    });
    const update = () => engine.onQuestions(questions.getQuestions());
    update();
    const stop = questions.subscribe(update);
    return () => {
      untap();
      stop();
    };
  }, [engine, tap, questions]);

  const player = controls?.player ?? null;
  useEffect(() => {
    if (!engine || !player) return;
    const update = () => engine.onPlayer(player.getState().status === "playing");
    update();
    return player.subscribe(update);
  }, [engine, player]);

  useEffect(() => {
    engine?.onVolume();
  }, [engine, sound.muted, sound.volume]);

  useEffect(() => {
    store({ handsFree: state.handsFree, muted: state.muted });
  }, [state.handsFree, state.muted]);

  const holdMode = engine !== null && !state.handsFree && !state.muted;
  useEffect(() => {
    if (!engine || !holdMode) return;
    const onDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || !startsHold(event, typing(event.target) ? "text" : "page")) return;
      event.preventDefault();
      engine.dispatch({ type: "hold" });
    };
    const onUp = (event: KeyboardEvent) => {
      if (endsHold(event)) engine.dispatch({ type: "release" });
    };
    const onBlur = () => engine.dispatch({ type: "release" });
    document.addEventListener("keydown", onDown);
    document.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("keydown", onDown);
      document.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
      engine.dispatch({ type: "release" });
    };
  }, [engine, holdMode]);

  const value = useMemo<VoiceValue>(
    () => ({
      engine,
      state,
      spoken,
      saying,
      activity,
      noted,
      hint,
      panelOpen,
      panelTab,
      railSlot,
      setRailSlot,
      setPanelOpen,
      setPanelTab,
      openPanel: (tab) => {
        setPanelTab(tab);
        setPanelOpen(true);
      },
      setHandsFree: (on) => engine?.dispatch({ type: "handsFree", on }),
      setMuted: (on) => engine?.dispatch({ type: "mute", on }),
      hold: () => engine?.dispatch({ type: "hold" }),
      release: () => engine?.dispatch({ type: "release" }),
    }),
    [engine, state, spoken, saying, activity, noted, hint, panelOpen, panelTab, railSlot],
  );

  return <VoiceContext.Provider value={value}>{children}</VoiceContext.Provider>;
}
