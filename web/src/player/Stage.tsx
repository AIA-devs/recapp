import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { shownAddress } from "../../../src/player/address.js";
import type { Frame, Position, Surface } from "../../../src/player/frame.js";
import { percent } from "../format";
import { CursorIcon } from "./icons";
import type { SnapshotImages } from "./useSnapshots";

export interface Viewport {
  width: number;
  height: number;
}

const AddressSlot = createContext<HTMLElement | null>(null);

export const SURFACE_MS = 420;

function useEntering(surface: Surface): Surface | null {
  const [last, setLast] = useState(surface);
  const [entering, setEntering] = useState<Surface | null>(null);
  if (surface !== last) {
    setLast(surface);
    setEntering(surface);
  }
  useEffect(() => {
    if (entering === null) return;
    const timer = setTimeout(() => setEntering(null), SURFACE_MS);
    return () => clearTimeout(timer);
  }, [entering]);
  return entering;
}

function Layer({ surface, shown, entering, children }: { surface: Surface; shown: Surface; entering: Surface | null; children: ReactNode }) {
  const active = surface === shown;
  return (
    <div className={`stage-layer stage-${surface}`} data-testid={`stage-${surface}`} data-active={active || undefined} data-entering={entering === surface || undefined} inert={!active || undefined}>
      {children}
    </div>
  );
}

export function Stage({
  surface,
  surfaces,
  viewport,
  screen,
  side,
  veil = null,
  chrome,
  over = null,
  dimmed = false,
}: {
  surface: Surface;
  surfaces: Surface[];
  viewport: Viewport;
  screen: ReactNode;
  side: ReactNode;
  veil?: ReactNode;
  chrome: (slot: (element: HTMLElement | null) => void) => ReactNode;
  over?: ReactNode;
  dimmed?: boolean;
}) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const entering = useEntering(surface);
  const style = { "--frame-ratio": viewport.width / viewport.height } as CSSProperties;
  return (
    <div className="window" data-testid="window" data-dimmed={dimmed || undefined} data-surface={surface} style={style}>
      <div className="window-body">
        {chrome(setSlot)}
        <AddressSlot.Provider value={slot}>
          <div className="stage" data-testid="stage" data-surface={surface} data-surfaces={surfaces.join(" ")}>
            <Layer surface="page" shown={surface} entering={entering}>
              {screen}
            </Layer>
            <Layer surface="visual" shown={surface} entering={entering}>
              {side}
            </Layer>
            {veil}
          </div>
        </AddressSlot.Provider>
      </div>
      {over}
    </div>
  );
}

export function BrowserFrame({ address, live, before, after, children }: { address: string; live?: boolean; before?: ReactNode; after?: ReactNode; children: ReactNode }) {
  const slot = useContext(AddressSlot);
  const bar = (
    <div className="address" data-live={live || undefined}>
      {before}
      <span className="address-text" data-testid="address" data-url={address} title={address}>
        {shownAddress(address)}
      </span>
      {after}
    </div>
  );
  return (
    <div className="browser" data-live={live || undefined}>
      {slot ? createPortal(bar, slot) : bar}
      {children}
    </div>
  );
}

function at(position: Position, viewport: Viewport): CSSProperties {
  return { left: percent(position.x / viewport.width), top: percent(position.y / viewport.height) };
}

export function SnapshotScreen({ frame, viewport, images }: { frame: Frame; viewport: Viewport; images: SnapshotImages }) {
  const { picture } = frame;
  const src = picture ? images.urls.get(picture.file) : undefined;
  const broken = picture !== null && images.failed.has(picture.file);
  return (
    <div className="screen" data-testid="screen">
      <img
        className="screen-image"
        data-testid="snapshot"
        data-before={picture?.before || undefined}
        src={src}
        hidden={!picture}
        alt={picture ? `The page at ${picture.url}` : ""}
        draggable={false}
      />
      {!picture && <div className="title-card">{frame.title}</div>}
      {frame.ring && <div className="ring" data-testid="ring" style={{ ...at(frame.ring, viewport), transform: `scale(${frame.ring.scale})`, opacity: frame.ring.opacity }} />}
      {frame.cursor && (
        <div className="cursor" data-testid="cursor" style={at(frame.cursor, viewport)}>
          <CursorIcon />
        </div>
      )}
      {(frame.failure !== null || broken) && (
        <div className="screen-notice" data-testid="step-failure" role="status">
          {frame.failure !== null ? `This step could not be shown: ${frame.failure}` : "This snapshot could not be loaded."}
        </div>
      )}
    </div>
  );
}
