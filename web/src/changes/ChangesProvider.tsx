import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from "react";
import type { LocalAgent } from "../../../src/agents/types.js";
import { COLLECT_MODE } from "../../../src/changes/feedback.js";
import type { Plan, PlannedRoute } from "../../../src/changes/handoff.js";
import { CHANGE_EVENTS, ChangeList, parseChangeMessage, type ChangesState } from "../../../src/changes/list.js";
import { refusalOf } from "../../../src/changes/refusal.js";
import type { Frozen, WorkSettings } from "../../../src/changes/review.js";
import { isChange } from "../../../src/changes/shape.js";
import { changeProblem } from "../../../src/changes/text.js";
import type { ChangeRequest, Mismatch } from "../../../src/changes/types.js";
import { momentOf } from "../../../src/conversation/moment.js";
import type { RecapView } from "../../../src/recap.js";
import { useConversation } from "../ask/ConversationProvider";
import { useLive } from "../live/LiveProvider";
import { useReturnToShow, type ReturnToShow } from "../player/ReturnToShow";
import { useMoment, useShowControls, type Moment, type ShowControls } from "../player/ShowProvider";

export type Done<T = null> = { ok: true; value: T } | { ok: false; status: number | null; error: string; body?: unknown };

export interface Refused {
  changed: Mismatch[];
  mode: string | null;
  agents: LocalAgent[] | null;
}

export interface ChangesValue {
  recap: RecapView;
  list: ChangeList;
  add(text: string, options?: { quiet?: boolean }): Promise<Done<ChangeRequest>>;
  edit(id: string, text: string): Promise<Done<ChangeRequest>>;
  remove(id: string): Promise<Done>;
  settings(): Promise<Done<WorkSettings>>;
  plan(ids: string[]): Promise<Done<Plan>>;
  send(frozen: Frozen): Promise<Done<string> & { refused?: Refused }>;
  newRecap(): Promise<Done<string>>;
}

const ChangesContext = createContext<ChangesValue | null>(null);
const EMPTY: ChangesState = { changes: [], run: null };

export function changesUrl(recapId: string, rest = ""): string {
  return `/api/recaps/${encodeURIComponent(recapId)}/changes${rest}`;
}

export function useChanges(): ChangesValue | null {
  return useContext(ChangesContext);
}

function noSubscription(): () => void {
  return () => {};
}

export function useChangesState(): ChangesState {
  const value = useChanges();
  return useSyncExternalStore(value?.list.subscribe ?? noSubscription, value?.list.getState ?? (() => EMPTY));
}

async function call<T>(url: string, method: string, body?: unknown): Promise<Done<T>> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: body === undefined ? {} : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return { ok: false, status: null, error: "RECAPP could not be reached. Check that it is still running, then try again." };
  }
  const parsed = response.status === 204 ? null : ((await response.json().catch(() => null)) as unknown);
  if (response.ok) return { ok: true, value: parsed as T };
  return { ok: false, status: response.status, error: refusalOf(response.status, (parsed as { error?: unknown } | null)?.error), body: parsed };
}

function isAgent(value: unknown): value is LocalAgent {
  const raw = (typeof value === "object" && value !== null ? value : {}) as Partial<LocalAgent>;
  return (
    typeof raw.id === "string" &&
    typeof raw.name === "string" &&
    (raw.kind === "running" || raw.kind === "thread" || raw.kind === "new") &&
    typeof raw.origin === "boolean" &&
    typeof raw.status === "string" &&
    typeof raw.holds === "boolean" &&
    (raw.problem === null || typeof raw.problem === "string") &&
    (raw.where === null || typeof raw.where === "string") &&
    (raw.cwd === null || typeof raw.cwd === "string")
  );
}

function agentsOf(value: unknown): LocalAgent[] | null {
  return Array.isArray(value) && value.every(isAgent) ? value.map((agent) => ({ ...agent, requests: Array.isArray(agent.requests) ? agent.requests : [] })) : null;
}

function isRoute(value: unknown): value is PlannedRoute {
  const raw = (typeof value === "object" && value !== null ? value : {}) as Partial<PlannedRoute>;
  return typeof raw.id === "string" && typeof raw.agent === "string" && typeof raw.reason === "string" && typeof raw.brief === "string";
}

function refusedOf(body: unknown): Refused {
  const raw = (typeof body === "object" && body !== null ? body : {}) as { changed?: unknown; mode?: unknown; agents?: unknown };
  const changed = Array.isArray(raw.changed)
    ? raw.changed.filter((item): item is Mismatch => typeof item === "object" && item !== null && typeof (item as Mismatch).id === "string" && typeof (item as Mismatch).reason === "string")
    : [];
  return { changed, mode: typeof raw.mode === "string" ? raw.mode : null, agents: agentsOf(raw.agents) };
}

function isSettings(value: unknown): value is WorkSettings {
  const raw = (typeof value === "object" && value !== null ? value : {}) as Partial<WorkSettings>;
  return typeof raw.mode === "string" && typeof raw.summary === "string" && typeof raw.port === "number";
}

export function ChangesProvider({ recap, children }: { recap: RecapView; children: ReactNode }) {
  const recapId = recap.id;
  const list = useMemo(() => new ChangeList(), [recapId]);
  const tap = useConversation()?.tap;
  const controls = useShowControls();
  const moment = useMoment();
  const controlsRef = useRef<ShowControls | null>(controls);
  controlsRef.current = controls;
  const momentRef = useRef<Moment | null>(moment);
  momentRef.current = moment;
  const returnToShow = useReturnToShow();
  const live = useLive();
  const onLiveRef = useRef(false);
  onLiveRef.current = live?.view === "live";
  const returnRef = useRef<ReturnToShow | null>(returnToShow);
  returnRef.current = returnToShow;

  useEffect(() => {
    if (!tap) return;
    let alive = true;
    const reconcile = async () => {
      const listed = await call<unknown>(changesUrl(recapId), "GET");
      if (alive && listed.ok && Array.isArray(listed.value)) list.reconcile(listed.value.filter(isChange));
    };
    const untap = tap({
      events: CHANGE_EVENTS,
      onOpen: () => {
        list.opened();
        void reconcile();
      },
      onMessage: (event, data) => {
        const message = parseChangeMessage(event, data);
        if (message) list.receive(message);
      },
    });
    return () => {
      alive = false;
      untap();
    };
  }, [tap, list, recapId]);

  const keep = useCallback(
    (done: Done<ChangeRequest>): Done<ChangeRequest> => {
      if (done.ok && isChange(done.value)) list.receive({ event: "change", data: done.value });
      return done;
    },
    [list],
  );

  const add = useCallback(
    async (text: string, options: { quiet?: boolean } = {}): Promise<Done<ChangeRequest>> => {
      const problem = changeProblem(text);
      if (problem) return { ok: false, status: null, error: problem };
      const show = controlsRef.current;
      const shown = momentRef.current;
      if (!show || !shown) return { ok: false, status: null, error: "The show is loading." };
      const at = momentOf(show.show, shown.frame);
      if (!options.quiet) {
        if (returnRef.current) returnRef.current.leave(at.time);
        else show.player.pause();
      }
      return keep(await call<ChangeRequest>(changesUrl(recapId), "POST", { text: text.trim(), at, live: onLiveRef.current }));
    },
    [recapId, keep],
  );

  const edit = useCallback(
    async (id: string, text: string): Promise<Done<ChangeRequest>> => {
      const problem = changeProblem(text);
      if (problem) return { ok: false, status: null, error: problem };
      return keep(await call<ChangeRequest>(changesUrl(recapId, `/${encodeURIComponent(id)}`), "PATCH", { text: text.trim() }));
    },
    [recapId, keep],
  );

  const remove = useCallback(
    async (id: string): Promise<Done> => {
      const known = list.find(id);
      const done = await call<null>(changesUrl(recapId, `/${encodeURIComponent(id)}`), "DELETE");
      if (done.ok && known) list.receive({ event: "change", data: { ...known, removed: true } });
      return done;
    },
    [recapId, list],
  );

  const settings = useCallback(async (): Promise<Done<WorkSettings>> => {
    const done = await call<unknown>(changesUrl(recapId, "/permissions"), "GET");
    if (!done.ok) return done;
    return isSettings(done.value) ? { ok: true, value: done.value } : { ok: false, status: null, error: "RECAPP did not say how the agents would work." };
  }, [recapId]);

  const plan = useCallback(
    async (ids: string[]): Promise<Done<Plan>> => {
      const done = await call<{ agents?: unknown; routes?: unknown }>(changesUrl(recapId, "/plan"), "POST", { ids });
      if (!done.ok) return done;
      const agents = agentsOf(done.value?.agents);
      const routes = done.value?.routes;
      if (!agents || !Array.isArray(routes) || !routes.every(isRoute)) return { ok: false, status: null, error: "RECAPP did not say which agent gets each change." };
      return { ok: true, value: { agents, routes } };
    },
    [recapId],
  );

  const send = useCallback(
    async (frozen: Frozen): Promise<Done<string> & { refused?: Refused }> => {
      const shown = frozen.mode === COLLECT_MODE ? { prompt: frozen.prompt } : { routes: frozen.routes, prompts: frozen.prompts };
      const done = await call<{ runId?: unknown }>(changesUrl(recapId, "/send"), "POST", {
        ids: frozen.items.map((item) => item.id),
        texts: frozen.items.map((item) => item.text),
        mode: frozen.mode,
        ...shown,
      });
      if (!done.ok) return done.status === 409 ? { ...done, refused: refusedOf(done.body) } : done;
      return { ok: true, value: typeof done.value?.runId === "string" ? done.value.runId : "" };
    },
    [recapId],
  );

  const newRecap = useCallback(async (): Promise<Done<string>> => {
    const done = await call<{ id?: unknown }>(changesUrl(recapId, "/recap"), "POST", {});
    if (!done.ok) return done;
    const id = done.value?.id;
    return typeof id === "string" ? { ok: true, value: id } : { ok: false, status: null, error: "RECAPP did not say which recap it started." };
  }, [recapId]);

  const value = useMemo<ChangesValue>(() => ({ recap, list, add, edit, remove, settings, plan, send, newRecap }), [recap, list, add, edit, remove, settings, plan, send, newRecap]);

  return <ChangesContext.Provider value={value}>{children}</ChangesContext.Provider>;
}
