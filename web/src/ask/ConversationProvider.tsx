import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import type { Question } from "../../../src/ask/types.js";
import { Conversation, parseStreamMessage } from "../../../src/conversation/conversation.js";
import { questionProblem } from "../../../src/conversation/field.js";
import { momentOf } from "../../../src/conversation/moment.js";
import type { RecapView } from "../../../src/recap.js";
import { eventsUrl, questionsUrl } from "../api";
import { useMoment, useShowControls, type Moment, type ShowControls } from "../player/ShowProvider";

export type Connection = "connecting" | "open" | "lost";

export type Readiness = { ready: true } | { ready: false; reason: string };

export type AskOutcome = { ok: true; id: string } | { ok: false; status: number | null; error: string };

export interface ConversationValue {
  recapId: string;
  conversation: Conversation;
  connection: Connection;
  readiness: Readiness;
  resumeAt: number | null;
  ask(text: string): Promise<AskOutcome>;
  resume(): void;
  seek(ms: number): void;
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

function readinessOf(recap: RecapView, controls: ShowControls | null): Readiness {
  const hasShow = recap.presentation !== null && recap.timeline !== null && recap.timeline.segments.length > 0;
  if (!hasShow && recap.status === "failed") return { ready: false, reason: "This recap could not be prepared, so there is no show to ask about." };
  if (!hasShow) return { ready: false, reason: "You can ask once the show is ready." };
  if (!recap.copyId) return { ready: false, reason: "This recap has no copy of the thread to answer questions." };
  if (!controls) return { ready: false, reason: "The show is loading." };
  return { ready: true };
}

function refusal(status: number, error: unknown): string {
  const said = typeof error === "string" && error.trim() !== "" ? error : null;
  if (status === 409) return said ?? "The recap is not ready for questions yet.";
  if (status === 429) return said ?? "Too many questions are waiting. Ask again when one of them is answered.";
  if (status === 404) return "This recap is no longer kept by RECAPP.";
  if (status >= 500) return `RECAPP could not take the question${said ? `: ${said}` : "."}`;
  return said ?? `RECAPP refused the question (${status}).`;
}

function revealPlayer(): void {
  const player = document.querySelector<HTMLElement>('[data-testid="player"]');
  if (!player) return;
  const box = player.getBoundingClientRect();
  if (box.top < 0 || box.top > window.innerHeight * 0.5) player.scrollIntoView({ block: "start", behavior: "smooth" });
}

function useEventStream(recapId: string, conversation: Conversation, onSeek: (ms: number) => void): Connection {
  const [connection, setConnection] = useState<Connection>("connecting");
  const seekRef = useRef(onSeek);
  seekRef.current = onSeek;

  useEffect(() => {
    let source: EventSource | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let failures = 0;
    let lastResync = 0;
    let stopped = false;
    setConnection("connecting");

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
      created.onopen = () => {
        failures = 0;
        setConnection("open");
      };
      created.onerror = () => {
        if (stopped || source !== created) return;
        setConnection("lost");
        if (created.readyState === EventSource.CLOSED) retryLater();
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

  return connection;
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

function useResumeMoment(recapId: string, controls: ShowControls | null): [number | null, (time: number | null) => void] {
  const [resumeAt, setResumeState] = useState<number | null>(() => storedResume(recapId));
  const player = controls?.player ?? null;

  const setResumeAt = useCallback(
    (time: number | null) => {
      storeResume(recapId, time);
      setResumeState(time);
    },
    [recapId],
  );

  useEffect(() => {
    setResumeState(storedResume(recapId));
  }, [recapId]);

  useEffect(() => {
    if (!player) return;
    const check = () => {
      if (player.getState().status === "playing") setResumeAt(null);
    };
    check();
    return player.subscribe(check);
  }, [player, setResumeAt]);

  return [resumeAt, setResumeAt];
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

  const readiness = readinessOf(recap, controls);
  const ready = readiness.ready;
  const reason = readiness.ready ? "" : readiness.reason;
  const stableReadiness = useMemo<Readiness>(() => (ready ? { ready: true } : { ready: false, reason }), [ready, reason]);

  const seekFromStream = useCallback((ms: number) => controlsRef.current?.player.seek(ms), []);
  const connection = useEventStream(recapId, conversation, seekFromStream);
  const [resumeAt, setResumeAt] = useResumeMoment(recapId, controls);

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
      if (response.status === 201 && typeof body.id === "string") {
        if (show.player.getState().status !== "playing") setResumeAt(at.time);
        return { ok: true, id: body.id };
      }
      return { ok: false, status: response.status, error: refusal(response.status, body.error) };
    },
    [recapId, stableReadiness, setResumeAt],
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
    () => ({ recapId, conversation, connection, readiness: stableReadiness, resumeAt, ask, resume, seek }),
    [recapId, conversation, connection, stableReadiness, resumeAt, ask, resume, seek],
  );

  return <ConversationContext.Provider value={value}>{children}</ConversationContext.Provider>;
}
