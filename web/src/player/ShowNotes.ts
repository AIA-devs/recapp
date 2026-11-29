import { useEffect, useRef } from "react";
import type { Moment } from "./ShowProvider";
import type { Show } from "../../../src/player/frame.js";
import { useChanges, useChangesState } from "../changes/ChangesProvider";
import { useVoice } from "../voice/VoiceProvider";

export function useShowNotes(show: Show | null | undefined, moment: Moment | null): void {
  const changes = useChanges();
  const list = useChangesState().changes;
  const voice = useVoice();
  const listRef = useRef(list);
  listRef.current = list;
  const opened = useRef<number | null>(null);
  const noted = useRef(new Set<string>());
  const pointIndex = moment?.frame.pointIndex ?? -1;
  const note = moment && moment.state.status === "playing" ? (show?.points[pointIndex]?.beats[moment.frame.beatIndex]?.note ?? null) : null;

  useEffect(() => {
    if (!note || !changes || opened.current === pointIndex) return;
    if (!noted.current.has(note) && !listRef.current.some((change) => change.text === note)) {
      noted.current.add(note);
      void changes.add(note, { quiet: true });
    }
    voice?.openPanel("changes");
    opened.current = pointIndex;
  }, [note, pointIndex, changes, voice]);

  useEffect(() => {
    if (opened.current === null || opened.current === pointIndex) return;
    opened.current = null;
    voice?.setPanelOpen(false);
  }, [pointIndex, voice]);
}
