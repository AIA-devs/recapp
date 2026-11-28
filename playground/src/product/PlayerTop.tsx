import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { PHONE, sizeBox, wantsRail, type StageSize } from "../state/viewParams";
import { railFits } from "./rail";

export function useRail(ratio: number | null): [RefObject<HTMLDivElement | null>, boolean] {
  const top = useRef<HTMLDivElement>(null);
  const [rail, setRail] = useState(false);
  useEffect(() => {
    const element = top.current;
    if (!element || ratio === null || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const style = getComputedStyle(element);
      const address = Number.parseFloat(style.getPropertyValue("--size-address")) || 0;
      const gap = Number.parseFloat(style.columnGap) || 0;
      setRail(railFits({ width: element.clientWidth, height: element.clientHeight, ratio, address, gap }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ratio]);
  return [top, rail];
}

export function Rail() {
  return (
    <aside className="rail" data-testid="rail" aria-label="The product's rail">
      <p className="rail-note">The product's rail stands here: the microphone, the points of the show, the buttons that open the panel.</p>
    </aside>
  );
}

export function PlayerTop({ size, ratio, children }: { size: StageSize; ratio: number; children: ReactNode }) {
  const [top, fits] = useRail(ratio);
  const fixed = sizeBox(size);
  const phone = size === "phone";
  const rail = fits && wantsRail(size);
  const style: CSSProperties | undefined = fixed ? (phone ? { width: PHONE.width } : { width: fixed.width, height: fixed.height }) : undefined;
  return (
    <div className="player-top" data-rail={rail || undefined} data-fixed={fixed ? "" : undefined} data-phone={phone ? "" : undefined} style={style} ref={top}>
      {children}
      {rail && <Rail />}
    </div>
  );
}
