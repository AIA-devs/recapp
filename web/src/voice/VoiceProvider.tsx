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
import { pointIndexAt } from "../../../src/player/timeline.js";
import { guideAllowed } from "../../../src/voice/guide.js";
import { BridgeController, type BridgeView } from "./bridge";
import { GuideController, type GuideView } from "./guide";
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
  bridge: BridgeController | null;
  bridgeView: BridgeView;
  guide: GuideController | null;
  guideView: GuideView;
  panelOpen: boolean;
  panelTab: string | null;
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
const NO_BRIDGE_VIEW: BridgeView = { shown: false, title: "", line: null };
const NO_GUIDE_VIEW: GuideView = { line: null };
const VoiceContext = createContext<VoiceValue | null>(null);

export function useVoice(): VoiceValue | null {
  return useContext(VoiceContext);
}

export interface SaidWords {
  text: string;
  words: string[];
  spoken: number | null;
}

export function useSaidWords(): SaidWords | null {
  const voice = useVoice();
  const engine = voice?.engine ?? null;
  const bridged = voice?.bridgeView.line ?? null;
  const guided = voice?.guideView.line ?? null;
  const line = bridged ?? guided;
  const answered = useSyncExternalStore(engine?.subscribe ?? noSubscription, engine?.getSayingWords ?? (() => NO_WORDS));
  const text = line ? line.text : (voice?.saying ?? null);
  const timed = line ? (line.words ?? NO_WORDS) : answered;
  const source = bridged ? (voice?.bridge ?? null) : guided ? (voice?.guide ?? null) : engine;
  const tokens = useMemo(() => (text === null || timed.length === 0 ? null : tokensOf(text)), [text, timed]);
  const [spoken, setSpoken] = useState<number | null>(null);

  useEffect(() => {
    if (!source || text === null || tokens === null) {
      setSpoken(null);
      return;
    }
    let frame = 0;
    const tick = () => {
      const elapsed = source.elapsedMs();
      setSpoken(elapsed === null ? tokens.length : wordsSpoken(text, timed, elapsed));
      if (elapsed !== null) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [source, text, timed, tokens]);

  return useMemo(() => (text === null || tokens === null ? null : { text, words: tokens, spoken }), [text, tokens, spoken]);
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

export function VoiceProvider({ recap, deferMic = false, children }: { recap: RecapView; deferMic?: boolean; children: ReactNode }) {
  const conversation = useConversation();
  const controls = useShowControls();
  const live = useLive();
  const point = useReturnPoint();
  const sound = useSound();
  const [preferences] = useState(() => (deferMic ? { ...stored(), muted: true } : stored()));
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<string | null>(null);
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

  const bridgeRef = useRef<BridgeController | null>(null);
  const guideRef = useRef<GuideController | null>(null);
  const pageUsed = useRef(false);
  const liveView = live?.view ?? null;
  useEffect(() => {
    if (liveView === "live" || liveView === "going") pageUsed.current = true;
  }, [liveView]);
  useEffect(() => {
    if (!point) return;
    const forget = () => {
      if (point.get() === null) pageUsed.current = false;
    };
    forget();
    return point.subscribe(forget);
  }, [point]);
  const engineRef = useRef<VoiceEngine | null>(null);
  const preferencesRef = useRef<Stored>(preferences);
  const [bridge, setBridge] = useState<BridgeController | null>(null);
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
      goOn: () => conversationRef.current?.goOn(),
      stopBridge: () => {
        bridgeRef.current?.cancel();
        guideRef.current?.cancel();
      },
    };
    const created = new VoiceEngine(deps, preferencesRef.current);
    setEngine(created);
    void created.start();
    return () => created.destroy();
  }, [recapId, narrated, ready]);

  engineRef.current = engine;
  const showNow = controls?.show ?? null;
  const playerNow = controls?.player ?? null;
  const narrationVoice = recap.narration?.voiceId ?? "";
  useEffect(() => {
    if (!playerNow || !point || !showNow) return;
    const created = new BridgeController({
      recapId,
      player: playerNow,
      titleAt: (time) => showNow.points[pointIndexAt(showNow.timeline, time)]?.title ?? "",
      sounding: (on) => engineRef.current?.setOutsideSound(on),
    });
    bridgeRef.current = created;
    setBridge(created);
    point.setBridge(created.back, () => pageUsed.current);
    const stop = playerNow.subscribe(() => created.onPlayer());
    void created.load();
    return () => {
      stop();
      point.setBridge(null);
      created.destroy();
      if (bridgeRef.current === created) bridgeRef.current = null;
      setBridge(null);
    };
  }, [recapId, playerNow, point, showNow, narrationVoice]);
  const bridgeView = useSyncExternalStore(bridge?.subscribe ?? noSubscription, bridge?.getView ?? (() => NO_BRIDGE_VIEW));

  const [guide, setGuide] = useState<GuideController | null>(null);
  useEffect(() => {
    const created = new GuideController({
      recapId,
      allowed: () => {
        const engine = engineRef.current;
        return guideAllowed(engine?.getState().phase ?? null, (engine?.getSaying() ?? null) !== null, bridgeRef.current?.getView().shown === true);
      },
      voiced: () => narrated && engineRef.current?.getState().service === "ready",
      sounding: (on) => engineRef.current?.setOutsideSound(on),
    });
    guideRef.current = created;
    setGuide(created);
    return () => {
      created.destroy();
      if (guideRef.current === created) guideRef.current = null;
      setGuide(null);
    };
  }, [recapId, narrated]);
  const guideView = useSyncExternalStore(guide?.subscribe ?? noSubscription, guide?.getView ?? (() => NO_GUIDE_VIEW));
  useEffect(() => {
    if (bridgeView.shown) guide?.cancel();
  }, [guide, bridgeView.shown]);
  useEffect(() => {
    if (!guide || !playerNow) return;
    return playerNow.subscribe(() => {
      if (playerNow.getState().status === "playing") guide.cancel();
    });
  }, [guide, playerNow]);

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
      events: ["speech", "player", "visual", "activity", "change"],
      onOpen: () => {},
      onMessage: (event, data) => {
        if (event === "player" || event === "visual") return engine.onPointer();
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
    bridge?.onVolume();
    guide?.onVolume();
  }, [engine, bridge, guide, sound.muted, sound.volume]);

  useEffect(() => {
    if (!engine) return;
    preferencesRef.current = { handsFree: state.handsFree, muted: state.muted };
    if (!deferMic) store(preferencesRef.current);
  }, [engine, deferMic, state.handsFree, state.muted]);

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
    const onBlur = () => {
      setTimeout(() => {
        if (!document.hasFocus()) engine.dispatch({ type: "release" });
      }, 0);
    };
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
      bridge,
      bridgeView,
      guide,
      guideView,
      panelOpen,
      panelTab,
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
    [engine, state, spoken, saying, activity, noted, hint, bridge, bridgeView, guide, guideView, panelOpen, panelTab],
  );

  return <VoiceContext.Provider value={value}>{children}</VoiceContext.Provider>;
}
