import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { goOnAction } from "../../../src/conversation/goOn.js";
import type { Moment as AskedMoment, PointingReport, Question, VisualPointing } from "../../../src/ask/types.js";
import { ActingFollower } from "../../../src/conversation/acting.js";
import { answering, Conversation, followsPointer, parseStreamMessage } from "../../../src/conversation/conversation.js";
import { questionProblem } from "../../../src/conversation/field.js";
import { momentOf, withChoices } from "../../../src/conversation/moment.js";
import { shownLayout } from "../../../src/player/frame.js";
import { crossSite, readinessOf, refusalOf, type Readiness } from "../../../src/conversation/readiness.js";
import { visualOnScreen } from "../../../src/player/visual.js";
import type { RecapView } from "../../../src/recap.js";
import { eventsUrl, pointedUrl, questionsUrl, recapsUrl } from "../api";
import { turnHub } from "../player/turnHub";
import { questionMatches } from "../../../src/turns.js";
import { STATIC_BASE } from "../static/mode";
import { useLive, type LiveControls } from "../live/LiveProvider";
import { useReturnToShow, type ReturnToShow } from "../player/ReturnToShow";
import { useMoment, useShowControls, type Moment, type ShowControls } from "../player/ShowProvider";
import { startedFrom, type StartedRecap } from "../recaps/started";

export type { Readiness };

export type Connection = "connecting" | "open" | "lost" | "denied" | "replaced";

export type AskOutcome = { ok: true; id: string } | { ok: false; status: number | null; error: string };

export interface AskOptions {
  spoken?: boolean;
  at?: AskedMoment | null;
}

export interface Denial {
  reason: string | null;
}

export interface StreamTap {
  events: readonly string[];
  onOpen(): void;
  onMessage(event: string, data: string): void;
}

export interface ConversationValue {
  recapId: string;
  conversation: Conversation;
  connection: Connection;
  denial: Denial | null;
  readiness: Readiness;
  begin(): void;
  cancel(): void;
  ask(text: string, options?: AskOptions): Promise<AskOutcome>;
  started: readonly StartedRecap[];
  recap(text: string): Promise<AskOutcome>;
  mark(): AskedMoment | null;
  leave(at: AskedMoment | null): AskedMoment | null;
  seek(ms: number): void;
  goOn(): void;
  reconnect(): void;
  tap(tap: StreamTap): () => void;
}

const ConversationContext = createContext<ConversationValue | null>(null);

const STREAM_EVENTS = ["question", "answer", "player", "visual", "closed"] as const;
const RETRY_FIRST_MS = 1000;
const RETRY_MOST_MS = 15_000;
const RESYNC_GAP_MS = 2000;
const ASKED_KEPT = 50;

export function useConversation(): ConversationValue | null {
  return useContext(ConversationContext);
}

const NO_QUESTIONS: readonly Question[] = [];

function noSubscription(): () => void {
  return () => {};
}

export function useQuestions(): readonly Question[] {
  const value = useConversation();
  return useSyncExternalStore(value?.conversation.subscribe ?? noSubscription, value?.conversation.getQuestions ?? (() => NO_QUESTIONS));
}

function revealPlayer(): void {
  const player = document.querySelector<HTMLElement>('[data-testid="player"]');
  if (!player) return;
  const box = player.getBoundingClientRect();
  if (box.top < 0 || box.top > window.innerHeight * 0.5) player.scrollIntoView({ block: "start", behavior: "smooth" });
}

function errorOf(body: unknown): string | null {
  const error = (body as { error?: unknown } | null)?.error;
  return typeof error === "string" && error.trim() !== "" ? error : null;
}

async function denialOf(recapId: string): Promise<Denial | null> {
  try {
    const response = await fetch(questionsUrl(recapId), { cache: "no-store" });
    if (response.status !== 403) return null;
    return { reason: errorOf(await response.json().catch(() => null)) };
  } catch {
    return null;
  }
}

function askedKey(recapId: string): string {
  return `recapp:asked:${recapId}`;
}

function storedAsked(recapId: string): Set<string> {
  try {
    const parsed = JSON.parse(window.sessionStorage.getItem(askedKey(recapId)) ?? "[]") as unknown;
    return new Set(Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

function storeAsked(recapId: string, asked: Set<string>): void {
  try {
    window.sessionStorage.setItem(askedKey(recapId), JSON.stringify([...asked].slice(-ASKED_KEPT)));
  } catch {
    return;
  }
}

interface Stream {
  connection: Connection;
  denial: Denial | null;
  deny(denial: Denial): void;
  reconnect(): void;
  tap(tap: StreamTap): () => void;
}

function attachTap(source: EventSource, tap: StreamTap, taps: Set<StreamTap>): void {
  for (const name of tap.events) source.addEventListener(name, (event) => taps.has(tap) && tap.onMessage(event.type, (event as MessageEvent<string>).data));
}

function useEventStream(recapId: string, conversation: Conversation, onPointer: (ms: number) => void, onVisual: (pointing: VisualPointing) => void): Stream {
  const taps = useRef(new Set<StreamTap>());
  const current = useRef<EventSource | null>(null);
  const tap = useCallback((added: StreamTap) => {
    taps.current.add(added);
    const live = current.current;
    if (live && live.readyState !== EventSource.CLOSED) attachTap(live, added, taps.current);
    if (live?.readyState === EventSource.OPEN) added.onOpen();
    return () => void taps.current.delete(added);
  }, []);
  const [connection, setConnection] = useState<Connection>("connecting");
  const [denial, setDenial] = useState<Denial | null>(null);
  const pointerRef = useRef(onPointer);
  pointerRef.current = onPointer;
  const visualRef = useRef(onVisual);
  visualRef.current = onVisual;
  const reopen = useRef<() => void>(() => {});

  useEffect(() => {
    let source: EventSource | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let failures = 0;
    let lastResync = 0;
    let stopped = false;
    setConnection("connecting");
    setDenial(null);

    const clearTimer = () => {
      if (timer) clearTimeout(timer);
      timer = null;
    };

    const retryLater = () => {
      if (stopped || timer) return;
      const wait = Math.min(RETRY_MOST_MS, RETRY_FIRST_MS * 2 ** Math.min(failures, 4));
      failures++;
      timer = setTimeout(() => {
        timer = null;
        open();
      }, wait);
    };

    const onMessage = (event: MessageEvent<string>) => {
      const message = parseStreamMessage(event.type, event.data);
      if (!message) return;
      if (message.event === "player") return pointerRef.current(message.data.seek);
      if (message.event === "visual") return visualRef.current(message.data);
      if (message.event === "closed") {
        source?.close();
        source = null;
        clearTimer();
        setConnection("replaced");
        return;
      }
      if (conversation.receive(message) !== "unknown" || Date.now() - lastResync < RESYNC_GAP_MS) return;
      lastResync = Date.now();
      open();
    };

    function open(): void {
      clearTimer();
      source?.close();
      const created = new EventSource(eventsUrl(recapId));
      source = created;
      current.current = created;
      for (const added of taps.current) attachTap(created, added, taps.current);
      created.onopen = () => {
        for (const added of taps.current) added.onOpen();
        failures = 0;
        setDenial(null);
        setConnection("open");
      };
      created.onerror = () => {
        if (stopped || source !== created) return;
        if (created.readyState !== EventSource.CLOSED) {
          setConnection("lost");
          return;
        }
        void denialOf(recapId).then((found) => {
          if (stopped || source !== created) return;
          if (found) {
            setDenial(found);
            setConnection("denied");
          } else {
            setConnection("lost");
          }
          retryLater();
        });
      };
      for (const name of STREAM_EVENTS) created.addEventListener(name, onMessage);
    }

    reopen.current = () => {
      if (stopped) return;
      failures = 0;
      setConnection((current) => (current === "denied" ? current : "connecting"));
      open();
    };
    open();
    const onOnline = () => {
      if (source && source.readyState !== EventSource.OPEN) open();
    };
    window.addEventListener("online", onOnline);
    return () => {
      stopped = true;
      reopen.current = () => {};
      window.removeEventListener("online", onOnline);
      clearTimer();
      source?.close();
    };
  }, [recapId, conversation]);

  const deny = useCallback((found: Denial) => {
    setDenial(found);
    setConnection("denied");
    reopen.current();
  }, []);
  const reconnect = useCallback(() => reopen.current(), []);

  return { connection, denial, deny, reconnect, tap };
}

function momentNow(controls: ShowControls | null, shown: Moment | null, live: LiveControls | null): AskedMoment | null {
  if (!controls || !shown) return null;
  const { frame, state } = shown;
  const pageInUse = live?.view === "live";
  const layout = shownLayout(frame.layout, { pageInUse, chosen: controls.stage.get(), time: state.time, playing: state.status === "playing" });
  return momentOf(controls.show, frame, controls.selection.at(frame.pointIndex), controls.place.at(frame.pointIndex), layout, pageInUse);
}

export function ConversationProvider({ recap, children }: { recap: RecapView; children: ReactNode }) {
  const recapId = recap.id;
  const conversation = useMemo(() => new Conversation(), [recapId]);
  const controls = useShowControls();
  const moment = useMoment();
  const returnToShow = useReturnToShow();
  const controlsRef = useRef<ShowControls | null>(controls);
  controlsRef.current = controls;
  const momentRef = useRef<Moment | null>(moment);
  momentRef.current = moment;
  const returnRef = useRef<ReturnToShow | null>(returnToShow);
  returnRef.current = returnToShow;
  const draft = useRef<AskedMoment | null>(null);
  const asked = useRef<Set<string>>(new Set());

  useEffect(() => {
    asked.current = storedAsked(recapId);
    draft.current = null;
  }, [recapId]);

  const live = useLive();
  const liveRef = useRef(live);
  liveRef.current = live;
  const follower = useMemo(() => new ActingFollower(), [conversation]);
  useEffect(() => {
    const check = () => {
      if (!follower.update(conversation.getQuestions(), asked.current)) return;
      controlsRef.current?.stage.set(null);
      liveRef.current?.showLive();
    };
    check();
    return conversation.subscribe(check);
  }, [conversation, follower]);
  const view = live?.view ?? null;
  const lastView = useRef(view);
  useEffect(() => {
    if (lastView.current === "live" && view !== "live") follower.left(conversation.getQuestions());
    lastView.current = view;
  }, [view, follower, conversation]);

  const onPointer = useCallback(
    (ms: number) => {
      const player = controlsRef.current?.player;
      if (!player || !followsPointer(conversation.getQuestions(), asked.current, player.getState().status)) return;
      if (returnRef.current) returnRef.current.seek(ms);
      else player.seek(ms);
    },
    [conversation],
  );
  const onVisual = useCallback(
    (pointing: VisualPointing) => {
      const now = controlsRef.current;
      const current = answering(conversation.getQuestions());
      if (!now || !current || current.id !== pointing.id || !asked.current.has(pointing.id)) return;
      const { player, show, pointer } = now;
      const report = (state: PointingReport["state"], applied: string[] = [], skipped: PointingReport["skipped"] = [], opened: string | null = null) => {
        const body: PointingReport = { call: pointing.call, state, applied, skipped, ...(opened ? { opened } : {}) };
        void fetch(pointedUrl(recapId, pointing.id), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => {});
      };
      if (player.getState().status === "playing") return report("playing");
      const go = (ms: number) => {
        if (returnRef.current) returnRef.current.seek(ms);
        else player.seek(ms);
      };
      let moved = false;
      const bring = () => {
        if (pointing.time === null || moved || player.getState().time === pointing.time) return false;
        moved = true;
        go(pointing.time);
        return true;
      };
      const onScreen = visualOnScreen(show, player.getState().time, pointing.pointIndex);
      const place = () => {
        pointer.show(pointing, (result) => {
          if (!result.drawn) return report("failed");
          if (result.applied.length === 0 && !onScreen && bring()) return place();
          report("pointed", result.applied, result.skipped, result.opened ?? null);
        });
      };
      if (!onScreen && !bring()) return report("failed");
      place();
      revealPlayer();
    },
    [conversation, recapId],
  );
  const { connection, denial, deny, reconnect, tap } = useEventStream(recapId, conversation, onPointer, onVisual);
  const [started, setStarted] = useState<readonly StartedRecap[]>([]);
  const keepStarted = useCallback((found: StartedRecap, over: boolean) => {
    setStarted((current) => {
      const at = current.findIndex((one) => one.id === found.id);
      if (at === -1) return [...current, found];
      return over ? current.map((one, index) => (index === at ? found : one)) : current;
    });
  }, []);
  useEffect(
    () =>
      tap({
        events: ["recap"],
        onOpen: () => {},
        onMessage: (_event, data) => {
          const found = startedFrom(data);
          if (found) keepStarted(found, true);
        },
      }),
    [tap, keepStarted],
  );
  const readiness = readinessOf(recap, controls !== null, denial !== null);
  const ready = readiness.ready;
  const reason = readiness.ready ? "" : readiness.reason;
  const stableReadiness = useMemo<Readiness>(() => (ready ? { ready: true } : { ready: false, reason }), [ready, reason]);

  const leaveShow = useCallback((): AskedMoment | null => {
    const at = momentNow(controlsRef.current, momentRef.current, liveRef.current);
    controlsRef.current?.pointer.clear();
    if (!at) return null;
    if (returnRef.current) returnRef.current.leave(at.time);
    else controlsRef.current?.player.pause();
    return at;
  }, []);

  const mark = useCallback((): AskedMoment | null => momentNow(controlsRef.current, momentRef.current, liveRef.current), []);

  const leave = useCallback(
    (at: AskedMoment | null): AskedMoment | null => {
      if (!at) return leaveShow();
      controlsRef.current?.pointer.clear();
      if (returnRef.current) returnRef.current.leave(at.time);
      else controlsRef.current?.player.pause();
      return at;
    },
    [leaveShow],
  );

  const begin = useCallback(() => {
    if (draft.current === null) draft.current = leaveShow();
  }, [leaveShow]);

  const cancel = useCallback(() => {
    draft.current = null;
  }, []);

  const ask = useCallback(
    async (text: string, options: AskOptions = {}): Promise<AskOutcome> => {
      const problem = questionProblem(text);
      if (problem) return { ok: false, status: null, error: problem };
      if (!stableReadiness.ready) return { ok: false, status: null, error: stableReadiness.reason };
      const given = options.at ?? null;
      const at = given ?? (draft.current ? withChoices(draft.current, momentNow(controlsRef.current, momentRef.current, liveRef.current)) : leaveShow());
      if (!at) return { ok: false, status: null, error: "The show is loading." };
      if (!given) draft.current = at;
      controlsRef.current?.pointer.clear();
      const ready = STATIC_BASE !== null && !turnHub.staged ? turnHub.armed : null;
      const armed = ready && (ready.change || questionMatches(text, ready.match)) ? ready : null;
      const turn = armed ? { turn: { answer: armed.answer, change: armed.change } } : {};
      let response: Response;
      try {
        response = await fetch(questionsUrl(recapId), {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(options.spoken ? { text: text.trim(), at, spoken: true, ...turn } : { text: text.trim(), at, ...turn }),
        });
      } catch {
        return { ok: false, status: null, error: "RECAPP could not be reached. Check that it is still running, then send the question again." };
      }
      const body = (await response.json().catch(() => ({}))) as { id?: unknown; error?: unknown };
      if (response.status === 201 && typeof body.id === "string") {
        if (!given) draft.current = null;
        const selection = controlsRef.current?.selection;
        if (at.selected && selection?.at(at.pointIndex)?.id === at.selected.id) selection.clear(at.pointIndex);
        asked.current.add(body.id);
        storeAsked(recapId, asked.current);
        turnHub.tried("ask");
        if (armed) turnHub.asked({ key: armed.key, text: text.trim(), spoken: options.spoken === true, answer: armed.answer, change: armed.change });
        return { ok: true, id: body.id };
      }
      if (response.status === 403 && !crossSite(body.error)) deny({ reason: errorOf(body) });
      return { ok: false, status: response.status, error: refusalOf(response.status, body.error) };
    },
    [recapId, stableReadiness, leaveShow, deny],
  );

  const startRecap = useCallback(
    async (text: string): Promise<AskOutcome> => {
      const now = momentNow(controlsRef.current, momentRef.current, liveRef.current);
      const at = draft.current ? withChoices(draft.current, now) : now;
      if (!at) return { ok: false, status: null, error: "The show is loading." };
      let response: Response;
      try {
        response = await fetch(recapsUrl(recapId), { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: text.trim(), at }) });
      } catch {
        return { ok: false, status: null, error: "RECAPP could not be reached. Check that it is still running, then try again." };
      }
      const body = (await response.json().catch(() => ({}))) as { id?: unknown; asked?: unknown; anchor?: unknown; error?: unknown };
      if ((response.status === 201 || response.status === 200) && typeof body.id === "string") {
        draft.current = null;
        const found = startedFrom(JSON.stringify({ ...body, parent: recapId }));
        if (found) keepStarted(found, false);
        return { ok: true, id: body.id };
      }
      return { ok: false, status: response.status, error: errorOf(body) ?? "RECAPP could not start the recap." };
    },
    [recapId, keepStarted],
  );

  const goOn = useCallback(() => {
    draft.current = null;
    const player = controlsRef.current?.player;
    if (!player) return;
    const back = returnRef.current;
    const action = goOnAction(back?.at ?? null, player.getState().status);
    if (action === "none") return;
    const live = liveRef.current;
    if (live?.view === "live") live.showSnapshots();
    if (action === "back") back?.back();
    else player.play();
  }, []);

  const goOnRef = useRef(goOn);
  goOnRef.current = goOn;
  useEffect(() => {
    const seen = new Map<string, string>();
    const handled = new Set<string>();
    const check = () => {
      for (const question of conversation.getQuestions()) {
        const before = seen.get(question.id);
        seen.set(question.id, question.status);
        if (question.status !== "done" || question.goOn !== true || question.speech !== undefined || before === undefined || before === "done") continue;
        if (!asked.current.has(question.id) || handled.has(question.id)) continue;
        handled.add(question.id);
        goOnRef.current();
      }
    };
    check();
    return conversation.subscribe(check);
  }, [conversation]);

  const seek = useCallback((ms: number) => {
    const back = returnRef.current;
    if (back) back.seek(ms);
    else controlsRef.current?.player.seek(ms);
    revealPlayer();
  }, []);

  const value = useMemo<ConversationValue>(
    () => ({ recapId, conversation, connection, denial, readiness: stableReadiness, begin, cancel, ask, started, recap: startRecap, mark, leave, seek, goOn, reconnect, tap }),
    [recapId, conversation, connection, denial, stableReadiness, begin, cancel, ask, started, startRecap, mark, leave, seek, goOn, reconnect, tap],
  );

  return <ConversationContext.Provider value={value}>{children}</ConversationContext.Provider>;
}
