import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import { COPY_RING_MS, copyCursorAt, drawnCursor, embedPill, frameScale, listedAt, listPlace, productAddress, shownLive, type CopyCursor, type DrawnCursor, type DrawnList, type EmbedPill, type EmbedState } from "../../../src/live-stage/embed.js";
import type { Frame } from "../../../src/player/frame.js";
import { VIEWPORT } from "../../../src/presentation.js";
import { clock, percent } from "../format";
import { Icon } from "../Icon";
import { keepFocus } from "../player/focus";
import { CursorIcon } from "../player/icons";
import { useReturnToShow } from "../player/ReturnToShow";
import { useShowControls } from "../player/ShowProvider";
import { BrowserFrame, SnapshotScreen, type Viewport } from "../player/Stage";
import type { SnapshotImages } from "../player/useSnapshots";
import type { LiveEngine } from "./engine";
import { useLiveEngine, useLiveStatus } from "./LiveProvider";
import "./live.css";

const CONTROL = "[data-live-control]";

interface StageProps {
  frame: Frame;
  viewport: Viewport;
  images: SnapshotImages;
}

export function LiveStage({ frame, viewport, images }: StageProps) {
  const engine = useLiveEngine();
  if (!engine) {
    return (
      <BrowserFrame address={frame.address}>
        <SnapshotScreen frame={frame} viewport={viewport} images={images} />
      </BrowserFrame>
    );
  }
  return <LiveBrowser engine={engine} frame={frame} viewport={viewport} images={images} />;
}

function fromControl(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(CONTROL) !== null;
}

function LiveBrowser({ engine, frame, viewport, images }: StageProps & { engine: LiveEngine }) {
  const status = useLiveStatus(engine);
  const controls = useShowControls();
  const returnToShow = useReturnToShow();
  const surface = useRef<HTMLDivElement>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const embed = engine.embed;
  const embedState: EmbedState = useSyncExternalStore(embed.subscribe, embed.getState);
  const framed = embedState.control;
  const handed = framed || embedState.waiting;
  const realShown = shownLive(embedState);

  const segment = controls?.show.timeline.segments[frame.segmentIndex] ?? null;
  const own = frame.acting ? (segment?.snapshotId ?? null) : null;
  const stepAction = controls?.show.points[frame.pointIndex]?.beats[frame.beatIndex]?.action ?? "";
  const drawn: DrawnCursor | null = realShown
    ? drawnCursor({
        acting: frame.acting,
        progress: frame.progress,
        action: stepAction,
        step: own,
        aim: embedState.aim,
        rest: embedState.rest,
        recorded: { cursor: frame.cursor, ring: frame.ring },
        page: VIEWPORT,
      })
    : null;
  const aimed = realShown && frame.target !== null && embedState.aim !== null && embedState.aim.snapshotId === own ? embedState.aim : null;
  const showList = realShown && frame.acting && stepAction === "select" && embedState.aim?.snapshotId === own && embedState.aim.options ? listedAt(embedState.aim, frame.progress, VIEWPORT).list : null;
  const drawnList = framed ? embedState.list : showList;
  const pill = embedPill(embedState);
  const ended = handed ? null : embedState.ended;

  useEffect(() => {
    const element = surface.current;
    if (!element || typeof ResizeObserver === "undefined") return;
    const measure = () => setScale(frameScale({ width: element.clientWidth, height: element.clientHeight }, VIEWPORT));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (fromControl(event.target) || handed || ended !== null) return;
    event.preventDefault();
    engine.takeControl();
  };

  const address = handed ? productAddress(embedState.place, frame.address || null) : frame.address;
  const returnAt = returnToShow?.at ?? null;
  const backLabel = `Back to the show${returnAt === null ? "" : ` at ${clock(returnAt)}`}`;

  return (
    <BrowserFrame
      address={address}
      live={handed}
      before={handed ? <LiveMarker /> : null}
      after={
        handed ? (
          <span className="live-actions">
            <button type="button" className="live-back" data-testid="back-to-show" title="Back to the show, from the moment you left it" onMouseDown={keepFocus} onClick={() => engine.giveBack()}>
              <Icon name="arrow-left" />
              <span className="live-wide">{backLabel}</span>
              <span className="live-narrow">Show</span>
            </button>
          </span>
        ) : (
          pill && <LivePill pill={pill} onClick={() => engine.takeControl()} />
        )
      }
    >
      <div
        ref={surface}
        className="live-surface"
        data-testid="live-surface"
        data-live-state={status?.state ?? "unknown"}
        data-framed={framed || undefined}
        data-embed={embedState.frame}
        data-in-step={embedState.inStep || undefined}
        data-shown={realShown ? "frame" : undefined}
        data-embed-waiting={embedState.waiting || undefined}
        data-ended={ended !== null || undefined}
        role="application"
        aria-label={framed ? "The live product in a frame" : "The show. Click the page to use the live product."}
        onPointerDown={onPointerDown}
      >
        {embedState.offered && (
          <div className="live-embed-box" data-testid="live-embed-box">
            <iframe
              ref={embed.attach}
              sandbox="allow-scripts allow-same-origin allow-forms allow-modals"
              allow="focus-without-user-activation"
              className="live-embed"
              data-testid="live-embed"
              title="The product, live"
              tabIndex={framed || realShown ? 0 : -1}
              aria-hidden={!(framed || realShown) || undefined}
              style={{ width: VIEWPORT.width, height: VIEWPORT.height, transform: `scale(${scale})` }}
            />
          </div>
        )}
        <SnapshotScreen frame={frame} viewport={viewport} images={images} />
        {drawnList && <ListView list={drawnList} scale={scale} />}
        {framed && embedState.copy && <CopyLayer copy={embedState.copy} typed={embedState.typed} />}
        {drawn && (
          <div className="live-drawn" data-testid="live-drawn" aria-hidden="true">
            {aimed && <div className="target" data-testid="live-drawn-target" style={{ left: percent(aimed.x / VIEWPORT.width), top: percent(aimed.y / VIEWPORT.height), width: percent(aimed.width / VIEWPORT.width), height: percent(aimed.height / VIEWPORT.height) }} />}
            {drawn.ring && <div className="ring" data-testid="live-drawn-ring" style={{ left: percent(drawn.ring.x / VIEWPORT.width), top: percent(drawn.ring.y / VIEWPORT.height), transform: `scale(${drawn.ring.scale})`, opacity: drawn.ring.opacity }} />}
            {drawn.cursor && (
              <div className="cursor" data-testid="live-drawn-cursor" data-x={Math.round(drawn.cursor.x)} data-y={Math.round(drawn.cursor.y)} style={{ left: percent(drawn.cursor.x / VIEWPORT.width), top: percent(drawn.cursor.y / VIEWPORT.height) }}>
                <CursorIcon />
              </div>
            )}
            {embedState.typed !== null && (
              <div className="live-typed" data-testid="live-typed" style={drawn.cursor ? { left: percent(drawn.cursor.x / VIEWPORT.width), top: percent(drawn.cursor.y / VIEWPORT.height) } : undefined}>
                {embedState.typed}
              </div>
            )}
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
              <button type="button" className="live-back" data-testid="back-to-show" onMouseDown={keepFocus} onClick={() => engine.giveBack()}>
                <Icon name="arrow-left" />
                <span className="live-wide">{backLabel}</span>
                <span className="live-narrow">Show</span>
              </button>
            </span>
          </div>
        )}
        {embedState.waiting && (
          <div className="live-banner" data-testid="live-embed-waiting" data-kind="busy" role="status">
            <span className="spinner" aria-hidden="true" />
            <span>Bringing the live page to this moment of the show…</span>
          </div>
        )}
        {framed && embedState.note !== null && embedState.note !== dismissed && (
          <div className="live-toasts" data-live-control>
            <div className="live-toast" data-testid="live-embed-note" data-kind="warning" role="status">
              <span className="live-toast-text" title={embedState.note}>
                {embedState.note}
              </span>
              <button type="button" className="live-close" aria-label="Dismiss" title="Dismiss" onMouseDown={keepFocus} onClick={() => setDismissed(embedState.note)}>
                <Icon name="close" />
              </button>
            </div>
          </div>
        )}
      </div>
    </BrowserFrame>
  );
}

function LiveMarker() {
  return (
    <span className="live-marker" data-testid="live-marker" title="This is the real product, not the show">
      <i className="live-dot" aria-hidden="true" />
      Live
      <span className="live-long live-marker-note">· the real product</span>
    </span>
  );
}

function LivePill({ pill, onClick }: { pill: EmbedPill; onClick: () => void }) {
  return (
    <button type="button" className="live-pill" data-testid="live-pill" data-tone={pill.tone} title={pill.title} onMouseDown={keepFocus} onClick={onClick}>
      <i className="live-dot" aria-hidden="true" />
      <span className="live-wide live-pill-text">{pill.text}</span>
      <span className="live-narrow">{pill.short}</span>
    </button>
  );
}

const COPY_LINGER_MS = 3000;
const LIST_FONT_PX = 15;

function ListView({ list, scale }: { list: DrawnList; scale: number }) {
  const place = listPlace(list.box, list.options.length, VIEWPORT);
  const height = list.options.length * place.rowHeight + 2 * place.pad;
  return (
    <div
      className="live-drawn-list"
      data-testid="live-drawn-list"
      aria-hidden="true"
      style={{
        left: percent(place.x / VIEWPORT.width),
        top: percent(place.y / VIEWPORT.height),
        width: percent(place.width / VIEWPORT.width),
        height: percent(height / VIEWPORT.height),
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

function onPage(x: number, y: number): { left: string; top: string } {
  return { left: percent(x / VIEWPORT.width), top: percent(y / VIEWPORT.height) };
}

function CopyLayer({ copy, typed }: { copy: CopyCursor; typed: string | null }) {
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
      {drawn.ring && <div className="ring" data-testid="live-copy-ring" style={{ ...onPage(drawn.ring.x, drawn.ring.y), transform: `scale(${drawn.ring.scale})`, opacity: drawn.ring.opacity }} />}
      {drawn.cursor && (
        <div className="cursor" data-testid="live-copy-cursor" data-x={Math.round(drawn.cursor.x)} data-y={Math.round(drawn.cursor.y)} style={onPage(drawn.cursor.x, drawn.cursor.y)}>
          <CursorIcon />
        </div>
      )}
      {typed !== null && drawn.cursor && (
        <div className="live-typed" data-testid="live-copy-typed" style={onPage(drawn.cursor.x, drawn.cursor.y)}>
          {typed}
        </div>
      )}
    </div>
  );
}
