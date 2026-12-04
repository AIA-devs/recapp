import { createContext, Fragment, useContext, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { shownAddress } from "../../../src/player/address.js";
import { pictureBoxes, pictureSizes, screenBox, sideBySide, type Frame, type Picture, type Position, type ScreenBox, type StageLayout } from "../../../src/player/frame.js";
import { sizeLabel } from "../../../src/viewport.js";
import { arrived, drawn, NO_LAYERS, pruned, swapped, type Layer } from "../../../src/player/layers.js";
import { typedTail } from "../../../src/live-stage/embed.js";
import { percent } from "../format";
import { keepFocus } from "./focus";
import { CursorIcon } from "./icons";
import type { SnapshotImages } from "./useSnapshots";

export interface Viewport {
  width: number;
  height: number;
}

const AddressSlot = createContext<HTMLElement | null>(null);

function StageCells({ layout, screen, side }: { layout: StageLayout; screen: ReactNode; side: ReactNode }) {
  const screenOff = layout !== "browser";
  const sideOff = layout !== "diagram";
  return (
    <>
      <div className="stage-cell stage-screen" data-off={screenOff || undefined} aria-hidden={screenOff || undefined}>
        {screen}
      </div>
      {side !== null && (
        <div className="stage-cell stage-side" data-off={sideOff || undefined} aria-hidden={sideOff || undefined}>
          {side}
        </div>
      )}
    </>
  );
}

export function Stage({
  layout,
  viewport,
  screen,
  side,
  veil = null,
  chrome,
  over = null,
  dimmed = false,
  switcher = null,
  ahead = null,
}: {
  layout: StageLayout;
  viewport: Viewport;
  screen: ReactNode;
  side: ReactNode;
  veil?: ReactNode;
  chrome: (slot: (element: HTMLElement | null) => void) => ReactNode;
  over?: ReactNode;
  dimmed?: boolean;
  switcher?: ReactNode;
  ahead?: ReactNode;
}) {
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const style = { "--frame-ratio": viewport.width / viewport.height } as CSSProperties;
  return (
    <div className="window" data-testid="window" data-dimmed={dimmed || undefined} style={style}>
      <div className="window-body">
        {chrome(setSlot)}
        <AddressSlot.Provider value={slot}>
          <div className="stage" data-layout={layout} data-testid="stage">
            <StageCells layout={layout} screen={screen} side={side} />
            {switcher}
            {veil}
            {ahead}
          </div>
        </AddressSlot.Provider>
      </div>
      {over}
    </div>
  );
}

export function StageAhead({ layout, children }: { layout: StageLayout; children: ReactNode }) {
  return (
    <div className="stage stage-ahead" data-layout={layout} aria-hidden="true" inert>
      <StageCells layout={layout} screen={null} side={children} />
    </div>
  );
}

export function StageSwitch({ to, onClick }: { to: StageLayout; onClick: () => void }) {
  const label = to === "diagram" ? "Show the diagram" : "Show the page";
  return (
    <button type="button" className="stage-switch" data-testid="stage-switch" data-to={to} title={`${label}; the show stays paused`} onMouseDown={keepFocus} onClick={onClick}>
      {label}
    </button>
  );
}

export function BrowserFrame({ address, tag = null, children }: { address: string; tag?: string | null; children: ReactNode }) {
  const slot = useContext(AddressSlot);
  const bar = (
    <div className="address">
      {tag && (
        <span className="address-live" data-testid="live-tag">
          <span className="address-live-dot" aria-hidden="true" />
          {tag}
        </span>
      )}
      <span className="address-text" data-testid="address" data-url={address} title={address}>
        {shownAddress(address)}
      </span>
    </div>
  );
  return (
    <div className="browser">
      {slot ? createPortal(bar, slot) : bar}
      {children}
    </div>
  );
}

const WHOLE: ScreenBox = { left: 0, top: 0, width: 1, height: 1 };

export function boxStyle(box: ScreenBox): CSSProperties {
  return { left: percent(box.left), top: percent(box.top), width: percent(box.width), height: percent(box.height) };
}

export function at(position: Position, size: Viewport, box: ScreenBox = WHOLE): CSSProperties {
  return { left: percent(box.left + (box.width * position.x) / size.width), top: percent(box.top + (box.height * position.y) / size.height) };
}

function deviceOf(picture: Picture | null, viewport: Viewport): ScreenBox | null {
  if (picture && sideBySide(picture)) return pictureBoxes(picture, viewport)[0] ?? null;
  if (!picture?.viewport) return null;
  const box = screenBox(picture.viewport, viewport);
  return box.width === 1 && box.height === 1 ? null : box;
}

function placed(picture: Picture, viewport: Viewport, shown: boolean): CSSProperties | undefined {
  const page = picture.page;
  const hidden: CSSProperties = shown ? {} : { visibility: "hidden" };
  const device = deviceOf(picture, viewport);
  const size = picture.viewport ?? viewport;
  if (!device) {
    if (!page) return shown ? undefined : hidden;
    return { ...hidden, bottom: "auto", height: `${(100 * page.height) / viewport.height}%`, transform: `translateY(${(-100 * page.scroll) / page.height}%)` };
  }
  const framed: CSSProperties = { ...hidden, ...boxStyle(device), right: "auto", bottom: "auto" };
  if (!page) return framed;
  const above = (100 * page.scroll) / page.height;
  const below = Math.max(0, (100 * (page.height - page.scroll - size.height)) / page.height);
  return {
    ...framed,
    height: `${(100 * device.height * page.height) / size.height}%`,
    transform: `translateY(${-above}%)`,
    clipPath: `inset(${above}% 0 ${below}% 0 round var(--radius-md))`,
  };
}

function ScreenImage({ layer, viewport, src, onReady }: { layer: Layer; viewport: Viewport; src: string | undefined; onReady: (file: string) => void }) {
  const { picture, file } = layer;
  const device = deviceOf(picture, viewport);
  const ready = (image: HTMLImageElement) => {
    void image.decode().then(
      () => onReady(file),
      () => onReady(file),
    );
  };
  return (
    <>
      {device && <div className="screen-device" data-testid={layer.front ? "screen-device" : undefined} style={{ ...boxStyle(device), visibility: layer.shown ? undefined : "hidden" }} />}
      <img
        className="screen-image"
        data-testid={layer.front ? "snapshot" : undefined}
        data-file={file}
        data-before={picture?.before || undefined}
        data-scroll={picture?.page ? Math.round(picture.page.scroll) : undefined}
        data-shown={layer.shown || undefined}
        data-device={device && picture ? sizeText(pictureSizes(picture)[0] ?? viewport) : undefined}
        style={picture ? placed(picture, viewport, layer.shown) : { visibility: "hidden" }}
        src={src}
        alt={layer.front && picture ? `The page at ${picture.url}` : ""}
        draggable={false}
        onLoad={(event) => ready(event.currentTarget)}
        onError={() => onReady(file)}
      />
    </>
  );
}

function sizeText(size: Viewport): string {
  return `${size.width}x${size.height}`;
}

export function SideFrames({ picture, viewport, images }: { picture: Picture; viewport: Viewport; images: SnapshotImages }) {
  const boxes = pictureBoxes(picture, viewport);
  const sizes = pictureSizes(picture);
  return (
    <>
      {(picture.side ?? []).map((shot, index) => {
        const box = boxes[index + 1];
        if (!box) return null;
        const src = shot.file === "" ? undefined : images.urls.get(shot.file);
        return (
          <Fragment key={index}>
            <div className="screen-device" style={boxStyle(box)} />
            {src && (
              <img
                className="screen-image"
                data-testid="side-snapshot"
                data-file={shot.file}
                data-device={sizeText(shot.viewport)}
                style={{ ...boxStyle(box), right: "auto", bottom: "auto" }}
                src={src}
                alt={`The page at ${picture.url}, ${sizeLabel(shot.viewport)}`}
                draggable={false}
              />
            )}
          </Fragment>
        );
      })}
      {sizes.map((size, index) => {
        const box = boxes[index];
        if (!box) return null;
        return (
          <div key={index} className="screen-size" data-testid="screen-size" data-size={sizeText(size)} style={{ left: percent(box.left), width: percent(box.width), top: percent(box.top + box.height) }}>
            {sizeLabel(size)}
          </div>
        );
      })}
    </>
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
  const size = picture?.viewport ?? viewport;
  const box = deviceOf(picture, viewport) ?? WHOLE;
  const device = shown.some((layer) => layer.shown && deviceOf(layer.picture, viewport) !== null);
  return (
    <div className="screen" data-testid="screen" data-device={device || undefined}>
      {shown.map((layer) => (
        <ScreenImage key={layer.file} layer={layer} viewport={viewport} src={images.urls.get(layer.file)} onReady={(file) => setLayers((before) => arrived(before, file))} />
      ))}
      {!shown.some((layer) => layer.front) && <img className="screen-image" data-testid="snapshot" hidden alt="" draggable={false} />}
      {picture && sideBySide(picture) && <SideFrames picture={picture} viewport={viewport} images={images} />}
      {!picture && <div className="title-card">{frame.title}</div>}
      {frame.ring && <div className="ring" data-testid="ring" style={{ ...at(frame.ring, size, box), transform: `scale(${frame.ring.scale})`, opacity: frame.ring.opacity }} />}
      {frame.cursor && (
        <div className="cursor" data-testid="cursor" style={at(frame.cursor, size, box)}>
          <CursorIcon />
        </div>
      )}
      {frame.typed && frame.cursor ? (
        <div className="typed" data-testid="typed" style={at(frame.cursor, size, box)}>
          {typedTail(frame.typed)}
        </div>
      ) : null}
      {(frame.failure !== null || broken) && (
        <div className="screen-notice" data-testid="step-failure" role="status">
          {frame.failure !== null ? `This step could not be shown: ${frame.failure}` : "This snapshot could not be loaded."}
        </div>
      )}
    </div>
  );
}
