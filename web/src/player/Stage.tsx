import type { CSSProperties, ReactNode } from "react";
import type { Box } from "../../../src/presentation.js";
import { shownAddress } from "../../../src/player/address.js";
import type { Frame, Position, StageLayout } from "../../../src/player/frame.js";
import { typedTail } from "../../../src/live-stage/embed.js";
import { percent } from "../format";
import { keepFocus } from "./focus";
import { CursorIcon } from "./icons";
import type { SnapshotImages } from "./useSnapshots";

export interface Viewport {
  width: number;
  height: number;
}

interface StageProps {
  layout: StageLayout;
  mixed: boolean;
  viewport: Viewport;
  screen: ReactNode;
  side: ReactNode;
  veil?: ReactNode;
  switcher?: ReactNode;
}

export function Stage({ layout, mixed, viewport, screen, side, veil = null, switcher = null }: StageProps) {
  const style = { "--frame-ratio": viewport.width / viewport.height } as CSSProperties;
  const screenOff = layout !== "browser";
  const sideOff = layout !== "diagram";
  return (
    <div className="stage" data-layout={layout} style={style} data-testid="stage">
      {(!screenOff || mixed) && (
        <div className="stage-cell stage-screen" data-off={screenOff || undefined} aria-hidden={screenOff || undefined}>
          {screen}
        </div>
      )}
      {side !== null && (
        <div className="stage-cell stage-side" data-off={sideOff || undefined} aria-hidden={sideOff || undefined}>
          {side}
        </div>
      )}
      {switcher}
      {veil}
    </div>
  );
}

export function StageSwitch({ layout, onClick }: { layout: StageLayout; onClick: () => void }) {
  const label = layout === "browser" ? "Show the diagram" : "Show the page";
  return (
    <button type="button" className="stage-switch" data-testid="stage-switch" data-to={layout === "browser" ? "diagram" : "browser"} title={`${label}, and pause the show`} onMouseDown={keepFocus} onClick={onClick}>
      {label}
    </button>
  );
}

export function BrowserFrame({ address, live, before, after, children }: { address: string; live?: boolean; before?: ReactNode; after?: ReactNode; children: ReactNode }) {
  return (
    <div className="browser" data-live={live || undefined}>
      <div className="address">
        <span className="lights" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        {before}
        <span className="address-text" data-testid="address" data-url={address} title={address}>
          {shownAddress(address)}
        </span>
        {after}
      </div>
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
        data-scroll={picture?.page ? Math.round(picture.page.scroll) : undefined}
        style={picture?.page ? { bottom: "auto", height: "auto", transform: `translateY(${(-100 * picture.page.scroll) / picture.page.height}%)` } : undefined}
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
      {frame.typed && frame.cursor ? (
        <div className="typed" data-testid="typed" style={at(frame.cursor, viewport)}>
          {typedTail(frame.typed)}
        </div>
      ) : null}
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
