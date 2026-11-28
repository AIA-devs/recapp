import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { MountedVisual } from "../product/library";
import { Transport } from "./transport";

export function useTransport(mounted: MountedVisual | null, autoplay: boolean, loop = false, hold?: number): Transport | null {
  const transport = useMemo(() => (mounted ? new Transport(mounted, () => performance.now(), { autoplay, loop, ...(hold === undefined ? {} : { hold }) }) : null), [mounted]);

  useEffect(() => {
    if (!transport) return;
    transport.autoplay = autoplay;
    transport.loop = loop;
  }, [transport, autoplay, loop]);

  useEffect(() => {
    if (!transport) return;
    let frame = 0;
    const loopFrame = () => {
      try {
        transport.tick();
      } catch {
        return;
      }
      frame = requestAnimationFrame(loopFrame);
    };
    frame = requestAnimationFrame(loopFrame);
    return () => cancelAnimationFrame(frame);
  }, [transport]);

  return transport;
}

const noSubscription = () => () => {};

export function useTransportVersion(transport: Transport | null): number {
  return useSyncExternalStore(transport ? transport.subscribe : noSubscription, () => transport?.version ?? -1);
}

export function useClock(transport: Transport | null): number {
  const [time, setTime] = useState(0);
  useEffect(() => {
    if (!transport) {
      setTime(0);
      return;
    }
    let frame = 0;
    const read = () => {
      let at = 0;
      try {
        at = Math.round(transport.time());
      } catch {
        return;
      }
      setTime((before) => (before === at ? before : at));
      frame = requestAnimationFrame(read);
    };
    frame = requestAnimationFrame(read);
    return () => cancelAnimationFrame(frame);
  }, [transport]);
  return time;
}
