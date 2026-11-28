import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Question } from "../../../src/ask/types.js";
import { Conversation, parseStreamMessage } from "../../../src/conversation/conversation.js";
import { questionProblem } from "../../../src/conversation/field.js";
import { momentOf } from "../../../src/conversation/moment.js";
import { readinessOf, refusalOf, type Readiness } from "../../../src/conversation/readiness.js";
import type { RecapView } from "../../../src/recap.js";
import { eventsUrl, questionsUrl } from "../api";
import { useMoment, useShowControls, type Moment, type ShowControls } from "../player/ShowProvider";

export type { Readiness };

export type Connection = "connecting" | "open" | "lost" | "denied";

export type AskOutcome = { ok: true; id: string } | { ok: false; status: number | null; error: string };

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
  resumeAt: number | null;
  ask(text: string): Promise<AskOutcome>;
  resume(): void;
  seek(ms: number): void;
  tap(tap: StreamTap): () => void;
}

const ConversationContext = createContext<ConversationValue | null>(null);

const STREAM_EVENTS = ["question", "answer", "player"] as const;
const RETRY_FIRST_MS = 1000;
const RETRY_MOST_MS = 15_000;
const RESYNC_GAP_MS = 2000;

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

function attachTap(source: EventSource, tap: StreamTap, taps: Set<StreamTap>): void {
  for (const name of tap.events) source.addEventListener(name, (event) => taps.has(tap) && tap.onMessage(event.type, (event as MessageEvent<string>).data));
}

function useEventStream(recapId: string, conversation: Conversation, onSeek: (ms: number) => void): { connection: Connection; denial: Denial | null; deny: (denial: Denial) => void; tap: (tap: StreamTap) => () => void } {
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
  const seekRef = useRef(onSeek);
  seekRef.current = onSeek;
  const deny = useCallback((found: Denial) => {
    setDenial(found);
    setConnection("denied");
  }, []);

  useEffect(() => {
    let source: EventSource | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let failures = 0;
    let lastResync = 0;
    let stopped = false;
    setConnection("connecting");
    setDenial(null);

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
      if (message.event === "player") return seekRef.current(message.data.seek);
      if (conversation.receive(message) !== "unknown" || Date.now() - lastResync < RESYNC_GAP_MS) return;
      lastResync = Date.now();
      open();
    };

    function open(): void {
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

    open();
    const onOnline = () => {
      if (source?.readyState !== EventSource.OPEN) {
        if (timer) clearTimeout(timer);
        timer = null;
        open();
      }
    };
    window.addEventListener("online", onOnline);
    return () => {
      stopped = true;
      window.removeEventListener("online", onOnline);
      if (timer) clearTimeout(timer);
      source?.close();
    };
  }, [recapId, conversation]);

  return { connection, denial, deny, tap };
}

function resumeKey(recapId: string): string {
  return `recapp:resume:${recapId}`;
}

function storedResume(recapId: string): number | null {
  try {
    const raw = window.sessionStorage.getItem(resumeKey(recapId));
    const value = Number(raw);
    return raw !== null && raw !== "" && Number.isFinite(value) && value >= 0 ? value : null;
  } catch {
    return null;
  }
}

function storeResume(recapId: string, time: number | null): void {
  try {
    if (time === null) window.sessionStorage.removeItem(resumeKey(recapId));
    else window.sessionStorage.setItem(resumeKey(recapId), String(Math.round(time)));
  } catch {
    return;
  }
}

function useResumeMoment(recapId: string, controls: ShowControls | null): [number | null, (time: number) => void] {
  const [resumeAt, setResumeState] = useState<number | null>(() => storedResume(recapId));
  const current = useRef(resumeAt);
  current.current = resumeAt;
  const player = controls?.player ?? null;

  const set = useCallback(
    (time: number | null) => {
      current.current = time;
      storeResume(recapId, time);
      setResumeState(time);
    },
    [recapId],
  );

  const keep = useCallback(
    (time: number) => {
      if (current.current === null) set(time);
    },
    [set],
  );

  useEffect(() => {
    setResumeState(storedResume(recapId));
  }, [recapId]);

  useEffect(() => {
    if (!player) return;
    const check = () => {
      if (current.current !== null && player.getState().status === "playing") set(null);
    };
    check();
    return player.subscribe(check);
  }, [player, set]);

  return [resumeAt, keep];
}

export function ConversationProvider({ recap, children }: { recap: RecapView; children: ReactNode }) {
  const recapId = recap.id;
  const conversation = useMemo(() => new Conversation(), [recapId]);
  const controls = useShowControls();
  const moment = useMoment();
  const controlsRef = useRef<ShowControls | null>(controls);
  controlsRef.current = controls;
  const momentRef = useRef<Moment | null>(moment);
  momentRef.current = moment;

  const seekFromStream = useCallback((ms: number) => controlsRef.current?.player.seek(ms), []);
  const { connection, denial, deny, tap } = useEventStream(recapId, conversation, seekFromStream);
  const readiness = readinessOf(recap, controls !== null, denial !== null);
  const ready = readiness.ready;
  const reason = readiness.ready ? "" : readiness.reason;
  const stableReadiness = useMemo<Readiness>(() => (ready ? { ready: true } : { ready: false, reason }), [ready, reason]);

  const [resumeAt, keepResume] = useResumeMoment(recapId, controls);

  const ask = useCallback(
    async (text: string): Promise<AskOutcome> => {
      const problem = questionProblem(text);
      if (problem) return { ok: false, status: null, error: problem };
      if (!stableReadiness.ready) return { ok: false, status: null, error: stableReadiness.reason };
      const show = controlsRef.current;
      const shown = momentRef.current;
      if (!show || !shown) return { ok: false, status: null, error: "The show is loading." };
      show.player.pause();
      const at = momentOf(show.show, shown.frame);
      let response: Response;
      try {
        response = await fetch(questionsUrl(recapId), {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: text.trim(), at }),
        });
      } catch {
        return { ok: false, status: null, error: "RECAPP could not be reached. Check that it is still running, then send the question again." };
      }
      const body = (await response.json().catch(() => ({}))) as { id?: unknown; error?: unknown };
      if (response.status === 403) {
        deny({ reason: errorOf(body) });
        return { ok: false, status: 403, error: refusalOf(403, body.error) };
      }
      if (response.status === 201 && typeof body.id === "string") {
        const status = show.player.getState().status;
        if (status !== "playing" && status !== "ended") keepResume(at.time);
        return { ok: true, id: body.id };
      }
      return { ok: false, status: response.status, error: refusalOf(response.status, body.error) };
    },
    [recapId, stableReadiness, keepResume, deny],
  );

  const resume = useCallback(() => {
    const show = controlsRef.current;
    if (show && resumeAt !== null) show.player.playFrom(resumeAt);
  }, [resumeAt]);

  const seek = useCallback((ms: number) => {
    const show = controlsRef.current;
    if (!show) return;
    show.player.seek(ms);
    revealPlayer();
  }, []);

  const value = useMemo<ConversationValue>(
    () => ({ recapId, conversation, connection, denial, readiness: stableReadiness, resumeAt, ask, resume, seek, tap }),
    [recapId, conversation, connection, denial, stableReadiness, resumeAt, ask, resume, seek, tap],
  );

  return <ConversationContext.Provider value={value}>{children}</ConversationContext.Provider>;
}
