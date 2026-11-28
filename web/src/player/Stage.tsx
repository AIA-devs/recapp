import { createContext, useContext, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { Box } from "../../../src/presentation.js";
import { shownAddress } from "../../../src/player/address.js";
import type { Frame, Position, StageLayout } from "../../../src/player/frame.js";
import { percent } from "../format";
import { CursorIcon } from "./icons";
import type { SnapshotImages } from "./useSnapshots";

export interface Viewport {
  width: number;
  height: number;
}

const AddressSlot = createContext<HTMLElement | null>(null);

export function Stage({
  layout,
  viewport,
  screen,
  side,
  veil = null,
  chrome,
  over = null,
  dimmed = false,
}: {
  layout: StageLayout;
  viewport: Viewport;
  screen: ReactNode;
  side: ReactNode;
  veil?: ReactNode;
  chrome: (slot: (element: HTMLElement | null) => void) => ReactNode;
  over?: ReactNode;
  dimmed?: boolean;
}) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const style = { "--frame-ratio": viewport.width / viewport.height } as CSSProperties;
  return (
    <div className="window" data-testid="window" data-dimmed={dimmed || undefined} style={style}>
      <div className="window-body">
        {chrome(setSlot)}
        <AddressSlot.Provider value={slot}>
          <div className="stage" data-layout={layout} data-testid="stage">
            {layout !== "diagram" && <div className="stage-cell stage-screen">{screen}</div>}
            {side !== null && <div className="stage-cell stage-side">{side}</div>}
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

function around(box: Box, viewport: Viewport): CSSProperties {
  return {
    left: percent(box.x / viewport.width),
    top: percent(box.y / viewport.height),
    width: percent(box.width / viewport.width),
    height: percent(box.height / viewport.height),
  };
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
      {frame.target && <div className="target" data-testid="target" style={around(frame.target, viewport)} />}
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
      {!images.ready && (
        <div className="screen-loading" data-testid="loading" role="status">
          <span className="spinner" aria-hidden="true" />
          <span>
            Loading snapshots {images.settled} of {images.total}
          </span>
          <span className="loading-bar" aria-hidden="true">
            <span style={{ width: percent(images.total === 0 ? 1 : images.settled / images.total) }} />
          </span>
        </div>
      )}
    </div>
  );
}
