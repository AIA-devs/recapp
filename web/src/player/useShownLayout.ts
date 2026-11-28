import { useSyncExternalStore } from "react";
import { shownLayout, type StageChoice, type StageLayout } from "../../../src/player/frame.js";
import { useLive } from "../live/LiveProvider";
import { useMoment, useShowControls } from "./ShowProvider";

function noSubscription(): () => void {
  return () => {};
}

function noChoice(): StageChoice | null {
  return null;
}

export function useShownLayout(): StageLayout | null {
  const controls = useShowControls();
  const moment = useMoment();
  const live = useLive();
  const chosen = useSyncExternalStore(controls?.stage.subscribe ?? noSubscription, controls?.stage.get ?? noChoice);
  if (!moment) return null;
  const pageInUse = live?.view === "going" || live?.view === "live";
  return shownLayout(moment.frame.layout, { pageInUse, chosen, time: moment.state.time, playing: moment.state.status === "playing" });
}
