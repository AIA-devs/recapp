import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Box } from "../../../src/presentation.js";
import { shownAddress } from "../../../src/player/address.js";
import type { Frame, Picture, Position, StageLayout } from "../../../src/player/frame.js";
import { arrived, drawn, NO_LAYERS, pruned, swapped, type Layer } from "../../../src/player/layers.js";
import { typedTail } from "../../../src/live-stage/embed.js";
import { percent } from "../format";
import { CursorIcon } from "./icons";
import type { SnapshotImages } from "./useSnapshots";

export interface Viewport {
  width: number;
  height: number;
}

export function Stage({ layout, viewport, screen, side, veil = null }: { layout: StageLayout; viewport: Viewport; screen: ReactNode; side: ReactNode; veil?: ReactNode }) {
  const style = { "--frame-ratio": viewport.width / viewport.height } as CSSProperties;
  return (
    <div className="stage" data-layout={layout} style={style} data-testid="stage">
      {layout !== "diagram" && <div className="stage-cell stage-screen">{screen}</div>}
      {side !== null && <div className="stage-cell stage-side">{side}</div>}
      {veil}
    </div>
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

function placed(picture: Picture, viewport: Viewport, shown: boolean): CSSProperties | undefined {
  const page = picture.page;
  const hidden: CSSProperties = shown ? {} : { visibility: "hidden" };
  if (!page) return shown ? undefined : hidden;
  return { ...hidden, bottom: "auto", height: `${(100 * page.height) / viewport.height}%`, transform: `translateY(${(-100 * page.scroll) / page.height}%)` };
}

function ScreenImage({ layer, viewport, src, onReady }: { layer: Layer; viewport: Viewport; src: string | undefined; onReady: (file: string) => void }) {
  const { picture, file } = layer;
  const ready = (image: HTMLImageElement) => {
    void image.decode().then(
      () => onReady(file),
      () => onReady(file),
    );
  };
  return (
    <img
      className="screen-image"
      data-testid={layer.front ? "snapshot" : undefined}
      data-file={file}
      data-before={picture?.before || undefined}
      data-scroll={picture?.page ? Math.round(picture.page.scroll) : undefined}
      data-shown={layer.shown || undefined}
      style={picture ? placed(picture, viewport, layer.shown) : { visibility: "hidden" }}
      src={src}
      alt={layer.front && picture ? `The page at ${picture.url}` : ""}
      draggable={false}
      onLoad={(event) => ready(event.currentTarget)}
      onError={() => onReady(file)}
    />
  );
}

export function SnapshotScreen({ frame, viewport, images }: { frame: Frame; viewport: Viewport; images: SnapshotImages }) {
  const { picture } = frame;
  const broken = picture !== null && images.failed.has(picture.file);
  const [layers, setLayers] = useState(NO_LAYERS);
  const last = useRef<Picture | null>(null);
  const coming = frame.coming;
  const current = pruned(swapped(layers, picture, last.current, coming), coming);
  if (current !== layers) setLayers(current);
  last.current = picture;
  const shown = drawn(current, picture, coming);
  return (
    <div className="screen" data-testid="screen">
      {shown.map((layer) => (
        <ScreenImage key={layer.file} layer={layer} viewport={viewport} src={images.urls.get(layer.file)} onReady={(file) => setLayers((before) => arrived(before, file))} />
      ))}
      {!shown.some((layer) => layer.front) && <img className="screen-image" data-testid="snapshot" hidden alt="" draggable={false} />}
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
