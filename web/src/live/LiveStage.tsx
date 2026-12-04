import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import { COPY_RING_MS, copyCursorAt, drawnCursor, framePlace, listedAt, listPlace, liveCover, liveLook, placeIn, productAddress, shownLive, sideChosen, type CopyCursor, type DrawnCursor, type DrawnList, type EmbedState, type Size } from "../../../src/live-stage/embed.js";
import { pictureBoxes, pictureSizes, screenBox, sideBySide, type Frame } from "../../../src/player/frame.js";
import { clock, percent } from "../format";
import { Icon } from "../Icon";
import { keepFocus } from "../player/focus";
import { CursorIcon } from "../player/icons";
import { useReturnToShow } from "../player/ReturnToShow";
import { useShowControls } from "../player/ShowProvider";
import { at, boxStyle, BrowserFrame, SnapshotScreen, type Viewport } from "../player/Stage";
import { useSnapshotAddresses, type SnapshotImages } from "../player/useSnapshots";
import type { LiveEngine } from "./engine";
import { useLiveEngine, useLiveStatus } from "./LiveProvider";
import "./live.css";
import "./liveTag.css";

import { TurnRingView } from "../player/TurnLayer";

const CONTROL = "[data-live-control]";

interface StageProps {
  frame: Frame;
  viewport: Viewport;
  images: SnapshotImages;
  shown?: boolean;
  tag?: string | null;
}

export function LiveStage({ frame, viewport, images, shown = true, tag = null }: StageProps) {
  const engine = useLiveEngine();
  const controls = useShowControls();
  const addresses = useSnapshotAddresses(controls?.recapId ?? "", controls?.show.snapshots.values() ?? []);
  if (!engine) {
    return (
      <BrowserFrame address={frame.address}>
        <SnapshotScreen frame={frame} viewport={viewport} images={images.urls.size > 0 ? images : addresses} />
      </BrowserFrame>
    );
  }
  return <LiveBrowser engine={engine} frame={frame} viewport={viewport} images={images} shown={shown} wished={tag} />;
}

function fromControl(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(CONTROL) !== null;
}

function LiveBrowser({ engine, frame, viewport, images, shown, wished }: { engine: LiveEngine; frame: Frame; viewport: Viewport; images: SnapshotImages; shown: boolean; wished: string | null }) {
  const status = useLiveStatus(engine);
  const controls = useShowControls();
  const returnToShow = useReturnToShow();
  const surface = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState<Size>({ width: 0, height: 0 });
  const embed = engine.embed;
  const embedState: EmbedState = useSyncExternalStore(embed.subscribe, embed.getState);
  const size = embedState.size;
  const box = screenBox(size, viewport);
  const device = box.width < 1 || box.height < 1;
  const { scale, left, top } = framePlace(room, size, viewport);
  const addresses = useSnapshotAddresses(controls?.recapId ?? "", controls?.show.snapshots.values() ?? []);
  const pictures = images.urls.size > 0 ? images : addresses;
  const framed = embedState.control;
  const handed = framed || embedState.waiting;
  const acted = frame.acting ? (controls?.show.timeline.segments[frame.segmentIndex]?.snapshotId ?? null) : null;
  const sided = !framed && (sideBySide(frame.picture) || sideBySide(acted === null ? null : controls?.show.snapshots.get(acted)));
  const realShown = !sided && shownLive(embedState);
  const look = liveLook(embedState);

  const point = controls?.show.points[frame.pointIndex] ?? null;
  const titled = frame.picture === null && !(point?.beats.some((beat) => beat.kind === "do") ?? false);
  const cover = titled ? null : sided ? "picture" : liveCover(embedState, frame.picture !== null);
  const segment = controls?.show.timeline.segments[frame.segmentIndex] ?? null;
  const own = frame.acting ? (segment?.snapshotId ?? null) : null;
  const stepAction = point?.beats[frame.beatIndex]?.action ?? "";
  const drawn: DrawnCursor | null = realShown
    ? drawnCursor({
        pace: frame.pace,
        elapsed: frame.elapsed,
        action: stepAction,
        step: own,
        aim: embedState.aim,
        rest: embedState.rest,
        recorded: { cursor: frame.cursor, ring: frame.ring },
        page: size,
      })
    : null;
  const showList = realShown && frame.pace && stepAction === "select" && embedState.aim?.snapshotId === own && embedState.aim.options ? listedAt(embedState.aim, frame.pace, frame.elapsed, size).list : null;
  const drawnList = framed ? embedState.list : showList;
  const ended = handed ? null : embedState.ended;

  useEffect(() => {
    const element = surface.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const measure = () => setRoom({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (fromControl(event.target) || handed || ended !== null || titled) return;
    event.preventDefault();
    const picture = frame.picture;
    if (!sided || !picture) {
      engine.takeControl();
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const chosen = sideChosen(pictureBoxes(picture, viewport), rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0);
    const size = pictureSizes(picture)[chosen];
    engine.takeControl(chosen > 0 && size ? { size, place: placeIn(picture.url) } : null);
  };

  const address = sided ? frame.address : productAddress(embedState.place, frame.address || null);
  const returnAt = returnToShow?.at ?? null;
  const backLabel = `Back to the show${returnAt === null ? "" : ` at ${clock(returnAt)}`}`;

  const tag = !shown ? null : framed ? "Live app · yours now" : sided && embedState.offered && !titled ? (wished ?? "Live app · click a size to try it") : realShown && !titled ? (wished ?? "Live app · click to try") : null;

  return (
    <BrowserFrame address={address} tag={tag}>
      <div
        ref={surface}
        className="live-surface"
        data-testid="live-surface"
        data-live-state={status?.state ?? "unknown"}
        data-framed={framed || undefined}
        data-embed={embedState.frame}
        data-in-step={embedState.inStep || undefined}
        data-shown={realShown ? "frame" : undefined}
        data-side={sided || undefined}
        data-look={look}
        data-embed-waiting={embedState.waiting || undefined}
        data-ended={ended !== null || undefined}
        role="application"
        aria-label={framed ? "The live product in a frame" : "The show on the live product. Click the page to use it."}
        onPointerDown={onPointerDown}
      >
        {realShown && !framed && <TurnRingView />}
        {embedState.offered && (
          <div className="live-embed-box" data-testid="live-embed-box" data-device={device || undefined}>
            {device && <div className="screen-device" style={boxStyle(box)} />}
            <iframe
              ref={embed.attach}
              sandbox="allow-scripts allow-same-origin allow-forms allow-modals"
              allow="focus-without-user-activation"
              className="live-embed"
              data-testid="live-embed"
              title="The product, live"
              tabIndex={framed || realShown ? 0 : -1}
              data-size={`${size.width}x${size.height}`}
              style={{ width: size.width, height: size.height, transform: `translate(${left}px, ${top}px) scale(${scale})`, borderRadius: device ? `calc(var(--radius-md) / ${scale})` : undefined }}
            />
          </div>
        )}
        {cover !== null && (
          <div className="live-cover" data-testid="live-cover" data-cover={cover}>
            {cover === "picture" && <SnapshotScreen frame={frame} viewport={viewport} images={pictures} />}
          </div>
        )}
        <div className="screen live-screen" data-testid="screen">
          {titled && <div className="title-card">{frame.title}</div>}
          {!titled && cover !== "picture" && look === "loading" && (
            <div className="live-loading" data-testid="live-loading" role="status" aria-label="Opening the product">
              <span className="spinner" aria-hidden="true" />
            </div>
          )}
        </div>
        <div className="live-page" data-testid="live-page" style={boxStyle(box)}>
          {drawnList && <ListView list={drawnList} scale={scale} size={size} />}
          {framed && embedState.copy && <CopyLayer copy={embedState.copy} typed={embedState.typed} size={size} />}
          {drawn && (
            <div className="live-drawn" data-testid="live-drawn" aria-hidden="true">
              {drawn.ring && <div className="ring" data-testid="live-drawn-ring" style={{ ...at(drawn.ring, size), transform: `scale(${drawn.ring.scale})`, opacity: drawn.ring.opacity }} />}
              {drawn.cursor && (
                <div className="cursor" data-testid="live-drawn-cursor" data-x={Math.round(drawn.cursor.x)} data-y={Math.round(drawn.cursor.y)} style={at(drawn.cursor, size)}>
                  <CursorIcon />
                </div>
              )}
              {embedState.typed !== null && (
                <div className="live-typed" data-testid="live-typed" style={drawn.cursor ? at(drawn.cursor, size) : undefined}>
                  {embedState.typed}
                </div>
              )}
            </div>
          )}
        </div>
        {!titled && cover !== "picture" && look === "catching-up" && (
          <div className="live-sign" data-testid="live-catching-up" role="status">
            <span className="spinner" aria-hidden="true" />
            <span>Catching up</span>
          </div>
        )}
        {ended !== null && (
          <div className="live-banner live-ended" data-testid="live-embed-ended" data-kind="bad" data-live-control role="alert">
            <span className="live-ended-text" data-testid="live-embed-reason" title={ended}>
              {ended}
            </span>
            <span className="live-ended-actions">
              <button type="button" className="live-retry" data-testid="live-retry" onMouseDown={keepFocus} onClick={() => engine.retry()}>
                Try again
              </button>
              {returnAt !== null && (
                <button type="button" className="live-back" data-testid="back-to-show" onMouseDown={keepFocus} onClick={() => engine.giveBack()}>
                  <Icon name="arrow-left" />
                  <span className="live-wide">{backLabel}</span>
                  <span className="live-narrow">Show</span>
                </button>
              )}
            </span>
          </div>
        )}
      </div>
    </BrowserFrame>
  );
}

const COPY_LINGER_MS = 3000;
const LIST_FONT_PX = 15;

function ListView({ list, scale, size }: { list: DrawnList; scale: number; size: Size }) {
  const place = listPlace(list.box, list.options.length, size);
  const height = list.options.length * place.rowHeight + 2 * place.pad;
  return (
    <div
      className="live-drawn-list"
      data-testid="live-drawn-list"
      aria-hidden="true"
      style={{
        left: percent(place.x / size.width),
        top: percent(place.y / size.height),
        width: percent(place.width / size.width),
        height: percent(height / size.height),
        fontSize: `${Math.max(8, LIST_FONT_PX * scale)}px`,
      }}
    >
      {list.options.map((option, index) => (
        <div
          key={`${index}-${option}`}
          className="live-drawn-option"
          data-marked={index === list.marked || undefined}
          data-current={index === list.current || undefined}
          data-disabled={list.disabled?.[index] || undefined}
          style={{ top: percent((place.pad + index * place.rowHeight) / height), height: percent(place.rowHeight / height) }}
        >
          {option || "\u00a0"}
        </div>
      ))}
    </div>
  );
}

function CopyLayer({ copy, typed, size }: { copy: CopyCursor; typed: string | null; size: Size }) {
  const [now, setNow] = useState(() => performance.now());
  const settled = copy.ringAt === null ? copy.startedAt + copy.moveMs : copy.ringAt + COPY_RING_MS;

  useEffect(() => {
    let request = 0;
    const tick = () => {
      const at = performance.now();
      setNow(at);
      request = at < settled ? requestAnimationFrame(tick) : 0;
    };
    request = requestAnimationFrame(tick);
    const hide = setTimeout(() => setNow(performance.now()), Math.max(0, settled + COPY_LINGER_MS - performance.now()) + 20);
    return () => {
      if (request !== 0) cancelAnimationFrame(request);
      clearTimeout(hide);
    };
  }, [copy, settled]);

  if (now > settled + COPY_LINGER_MS && typed === null) return null;
  const drawn = copyCursorAt(copy, now);
  return (
    <div className="live-drawn" data-testid="live-copy" aria-hidden="true">
      {drawn.ring && <div className="ring" data-testid="live-copy-ring" style={{ ...at(drawn.ring, size), transform: `scale(${drawn.ring.scale})`, opacity: drawn.ring.opacity }} />}
      {drawn.cursor && (
        <div className="cursor" data-testid="live-copy-cursor" data-x={Math.round(drawn.cursor.x)} data-y={Math.round(drawn.cursor.y)} style={at(drawn.cursor, size)}>
          <CursorIcon />
        </div>
      )}
      {typed !== null && drawn.cursor && (
        <div className="live-typed" data-testid="live-copy-typed" style={at(drawn.cursor, size)}>
          {typed}
        </div>
      )}
    </div>
  );
}
