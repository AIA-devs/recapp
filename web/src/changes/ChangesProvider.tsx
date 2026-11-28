import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from "react";
import { CHANGE_EVENTS, ChangeList, parseChangeMessage, type ChangesState } from "../../../src/changes/list.js";
import { refusalOf } from "../../../src/changes/refusal.js";
import { isChange } from "../../../src/changes/shape.js";
import { changeProblem } from "../../../src/changes/text.js";
import type { ChangeRequest } from "../../../src/changes/types.js";
import { momentOf } from "../../../src/conversation/moment.js";
import type { RecapView } from "../../../src/recap.js";
import { useConversation } from "../ask/ConversationProvider";
import { useReturnToShow, type ReturnToShow } from "../player/ReturnToShow";
import { useMoment, useShowControls, type Moment, type ShowControls } from "../player/ShowProvider";

export type Done<T = null> = { ok: true; value: T } | { ok: false; status: number | null; error: string };

export interface ChangesValue {
  recap: RecapView;
  list: ChangeList;
  add(text: string): Promise<Done<ChangeRequest>>;
  edit(id: string, text: string): Promise<Done<ChangeRequest>>;
  remove(id: string): Promise<Done>;
  send(ids: string[]): Promise<Done<string>>;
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
  return { ok: false, status: response.status, error: refusalOf(response.status, (parsed as { error?: unknown } | null)?.error) };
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
    async (text: string): Promise<Done<ChangeRequest>> => {
      const problem = changeProblem(text);
      if (problem) return { ok: false, status: null, error: problem };
      const show = controlsRef.current;
      const shown = momentRef.current;
      if (!show || !shown) return { ok: false, status: null, error: "The show is loading." };
      const at = momentOf(show.show, shown.frame);
      if (returnRef.current) returnRef.current.leave(at.time);
      else show.player.pause();
      return keep(await call<ChangeRequest>(changesUrl(recapId), "POST", { text: text.trim(), at }));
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

  const send = useCallback(
    async (ids: string[]): Promise<Done<string>> => {
      const done = await call<{ runId?: unknown }>(changesUrl(recapId, "/send"), "POST", { ids });
      if (!done.ok) return done;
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

  const value = useMemo<ChangesValue>(() => ({ recap, list, add, edit, remove, send, newRecap }), [recap, list, add, edit, remove, send, newRecap]);

  return <ChangesContext.Provider value={value}>{children}</ChangesContext.Provider>;
}
