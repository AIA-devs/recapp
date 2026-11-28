import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { isEscapeTwice, planPress, pointerMessage, textMessages, TouchGesture, wheelMessage, type KeyMessage, type KeyPressLike } from "../../../src/live-stage/messages.js";
import { scaleOf, toPage, type PagePoint } from "../../../src/live-stage/point.js";
import { stageView, type Cover, type Pill, type Toast } from "../../../src/live-stage/view.js";
import type { Frame } from "../../../src/player/frame.js";
import { VIEWPORT } from "../../../src/presentation.js";
import { percent } from "../format";
import { keepFocus } from "../player/focus";
import { useShowControls } from "../player/ShowProvider";
import { BrowserFrame, SnapshotScreen, type Viewport } from "../player/Stage";
import type { SnapshotImages } from "../player/useSnapshots";
import type { LiveEngine } from "./engine";
import { BackIcon, CloseIcon, KeyboardIcon } from "./icons";
import { useLiveEngine, useStage } from "./LiveProvider";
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

function pressOf(event: KeyboardEvent): KeyPressLike {
  return {
    key: event.key,
    code: event.code,
    shiftKey: event.shiftKey,
    ctrlKey: event.ctrlKey,
    altKey: event.altKey,
    metaKey: event.metaKey,
    isComposing: event.nativeEvent.isComposing,
  };
}

function fromControl(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(CONTROL) !== null;
}

function LiveBrowser({ engine, frame, viewport, images }: StageProps & { engine: LiveEngine }) {
  const stage = useStage(engine);
  const controls = useShowControls();
  const surface = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ id: number; gesture: TouchGesture } | null>(null);
  const buttons = useRef(new Map<number, number>());
  const keys = useRef(new Map<string, KeyMessage>());
  const lastEscape = useRef<number | null>(null);
  const moving = useRef<{ at: PagePoint; frame: number } | null>(null);
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState<string | null>(null);

  const mode = stage.mode;
  const onLive = mode === "live";
  const taking = mode === "going" || mode === "live";
  const captured = focused && taking;
  const view = stageView(stage, engine.snapshots, dismissed);

  useEffect(() => {
    if (captured && controls) return controls.suspendKeys();
  }, [captured, controls]);

  useEffect(() => {
    if (!taking) surface.current?.blur();
  }, [taking]);

  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      if (engine.getState().mode === "returning" || fromControl(event.target)) return;
      const at = pageAt(element, event.clientX, event.clientY);
      if (!at?.inside) return;
      event.preventDefault();
      const message = wheelMessage(at, event, VIEWPORT);
      if (message) engine.input([message]);
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [engine]);

  useEffect(
    () => () => {
      if (moving.current) cancelAnimationFrame(moving.current.frame);
    },
    [],
  );

  const take = () => surface.current?.focus({ preventScroll: true });
  const giveBack = () => surface.current?.blur();

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (fromControl(event.target) || engine.getState().mode === "returning") return;
    const at = pageAt(event.currentTarget, event.clientX, event.clientY);
    if (!at?.inside) return;
    take();
    if (event.pointerType === "touch") {
      const rect = event.currentTarget.getBoundingClientRect();
      gesture.current = { id: event.pointerId, gesture: new TouchGesture(event.clientX, event.clientY, at, scaleOf(rect, VIEWPORT)) };
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    buttons.current.set(event.pointerId, event.button);
    engine.input([pointerMessage("move", at), pointerMessage("down", at, event.button)]);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = engine.getState().mode;
    const touch = gesture.current;
    if (touch && touch.id === event.pointerId) {
      const wheel = touch.gesture.move(event.clientX, event.clientY);
      if (wheel && current === "live") engine.input([wheel]);
      return;
    }
    if (event.pointerType === "touch") return;
    if (current !== "live" && !(current === "going" && buttons.current.has(event.pointerId))) return;
    const at = pageAt(event.currentTarget, event.clientX, event.clientY);
    if (!at) return;
    if (moving.current) {
      moving.current.at = at;
      return;
    }
    moving.current = {
      at,
      frame: requestAnimationFrame(() => {
        const latest = moving.current?.at;
        moving.current = null;
        if (latest) engine.input([pointerMessage("move", latest)]);
      }),
    };
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const touch = gesture.current;
    if (touch && touch.id === event.pointerId) {
      gesture.current = null;
      engine.input(touch.gesture.end());
      return;
    }
    const button = buttons.current.get(event.pointerId);
    if (button === undefined) return;
    buttons.current.delete(event.pointerId);
    const at = pageAt(event.currentTarget, event.clientX, event.clientY);
    if (!at) return;
    if (moving.current) {
      cancelAnimationFrame(moving.current.frame);
      moving.current = null;
    }
    engine.input([pointerMessage("up", at, button)]);
  };

  const onPointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    if (gesture.current?.id === event.pointerId) gesture.current = null;
    onPointerUp(event);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!taking || fromControl(event.target)) return;
    const press = pressOf(event);
    const now = performance.now();
    if (isEscapeTwice(press, lastEscape.current, now)) {
      event.preventDefault();
      lastEscape.current = null;
      giveBack();
      return;
    }
    lastEscape.current = press.key === "Escape" ? now : null;
    const plan = planPress(press, "down");
    if (plan.kind !== "send") return;
    event.preventDefault();
    keys.current.set(press.code || press.key, plan.message);
    engine.input([plan.message]);
  };

  const onKeyUp = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!taking || fromControl(event.target)) return;
    const plan = planPress(pressOf(event), "up");
    if (plan.kind !== "send") return;
    event.preventDefault();
    keys.current.delete(event.code || event.key);
    engine.input([plan.message]);
  };

  const onPaste = (event: ClipboardEvent<HTMLDivElement>) => {
    if (!taking) return;
    event.preventDefault();
    engine.input(textMessages(event.clipboardData.getData("text/plain")));
  };

  const onBlur = () => {
    setFocused(false);
    const held = [...keys.current.values()];
    keys.current.clear();
    engine.input(held.map((message) => ({ ...message, action: "up" as const })));
  };

  const back = () => engine.dispatch({ type: "back" });
  const retry = () => engine.dispatch({ type: "retry" });
  const dismiss = (toast: Toast) => (toast.kind === "warning" ? setDismissed(toast.text) : engine.dispatch({ type: "dismiss" }));
  const tryLive = () => {
    engine.dispatch({ type: "open" });
    take();
  };

  const address = onLive ? (stage.status?.url ?? "") : frame.address;

  return (
    <BrowserFrame
      address={address}
      live={onLive}
      before={onLive ? <LiveMarker outside={stage.cause === "outside"} /> : null}
      after={
        onLive ? (
          <span className="live-actions">
            <KeysChip captured={captured} onTake={take} onGiveBack={giveBack} />
            <button type="button" className="live-back" data-testid="back-to-show" title="Back to the show, from the moment you left it" onMouseDown={keepFocus} onClick={back}>
              <BackIcon />
              <span className="live-wide">Back to the show</span>
              <span className="live-narrow">Show</span>
            </button>
          </span>
        ) : (
          view.pill && <LivePill pill={view.pill} onTry={tryLive} onRetry={retry} />
        )
      }
    >
      <div
        ref={surface}
        className="live-surface"
        data-testid="live-surface"
        data-mode={mode}
        data-cause={stage.cause ?? undefined}
        data-live-state={stage.status?.state ?? "unknown"}
        data-connected={stage.connected}
        data-target={stage.target ?? undefined}
        data-keys={captured || undefined}
        tabIndex={-1}
        role="application"
        aria-label={onLive ? "The live product. Keys and clicks go to it." : "The show. Click the page to use the live product."}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onMouseDown={(event) => event.preventDefault()}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={onKeyDown}
        onKeyUp={onKeyUp}
        onPaste={onPaste}
        onFocus={() => setFocused(true)}
        onBlur={onBlur}
      >
        <SnapshotScreen frame={frame} viewport={viewport} images={images} />
        {onLive && <LiveCanvas engine={engine} />}
        {view.banner && (
          <div className="live-banner" data-testid="live-banner" data-kind={view.banner.kind} role="status">
            {view.banner.kind !== "outside" && <span className="spinner" aria-hidden="true" />}
            <span>{view.banner.text}</span>
          </div>
        )}
        {view.toasts.length > 0 && (
          <div className="live-toasts" data-live-control>
            {view.toasts.map((toast) => (
              <div key={toast.kind} className="live-toast" data-testid={`live-${toast.kind}`} data-kind={toast.kind} role="status">
                <span className="live-toast-text" title={toast.text}>
                  {toast.text}
                </span>
                <button type="button" className="live-close" aria-label="Dismiss" title="Dismiss" onMouseDown={keepFocus} onClick={() => dismiss(toast)}>
                  <CloseIcon />
                </button>
              </div>
            ))}
          </div>
        )}
        {view.cover && <LiveCover cover={view.cover} onRetry={retry} onBack={back} />}
      </div>
    </BrowserFrame>
  );
}

function pageAt(element: HTMLElement, clientX: number, clientY: number): PagePoint | null {
  return toPage(clientX, clientY, element.getBoundingClientRect(), VIEWPORT);
}

function LiveMarker({ outside }: { outside: boolean }) {
  return (
    <span className="live-marker" data-testid="live-marker" title="This is the real product, not the show">
      <i className="live-dot" aria-hidden="true" />
      Live
      <span className="live-long live-marker-note">{outside ? "· changed for you" : "· the real product"}</span>
    </span>
  );
}

function KeysChip({ captured, onTake, onGiveBack }: { captured: boolean; onTake: () => void; onGiveBack: () => void }) {
  return (
    <button
      type="button"
      className="live-keys"
      data-testid="live-keys"
      data-captured={captured || undefined}
      title={captured ? "Your keys go to the page. Press Esc twice, or click here, to use them for the show again" : "Send your keys to the page"}
      onMouseDown={keepFocus}
      onClick={captured ? onGiveBack : onTake}
    >
      <KeyboardIcon />
      <span className="live-long">{captured ? "Keys go to the page · Esc Esc to stop" : "Type into the page"}</span>
      <span className="live-medium">{captured ? "Esc Esc" : "Type"}</span>
    </button>
  );
}

function LivePill({ pill, onTry, onRetry }: { pill: Pill; onTry: () => void; onRetry: () => void }) {
  const content = (
    <>
      <i className="live-dot" aria-hidden="true" />
      <span className="live-wide">{pill.text}</span>
      <span className="live-narrow">{pill.short}</span>
    </>
  );
  if (pill.action === null) {
    return (
      <span className="live-pill" data-testid="live-pill" data-tone={pill.tone} title={pill.title}>
        {content}
      </span>
    );
  }
  return (
    <button type="button" className="live-pill" data-testid="live-pill" data-tone={pill.tone} title={pill.title} onMouseDown={keepFocus} onClick={pill.action === "retry" ? onRetry : onTry}>
      {content}
    </button>
  );
}

function LiveCover({ cover, onRetry, onBack }: { cover: Cover; onRetry: () => void; onBack: () => void }) {
  const busy = cover.kind === "going";
  const card: ReactNode = (
    <div className="live-card" role={busy ? "status" : "alert"} onClick={(event) => event.stopPropagation()}>
      <div className="live-card-title">
        {busy && <span className="spinner" aria-hidden="true" />}
        {cover.title}
      </div>
      <p className="live-card-detail">
        {cover.detail}
        {cover.progress && cover.progress.total > 0 && `: step ${cover.progress.done} of ${cover.progress.total}`}
      </p>
      {cover.progress && (
        <span className="loading-bar live-progress" aria-hidden="true">
          <span style={{ width: percent(cover.progress.total === 0 ? 0 : cover.progress.done / cover.progress.total) }} />
        </span>
      )}
      {cover.note && <p className="live-card-note">{cover.note}</p>}
      <div className="live-card-actions">
        {cover.action && (
          <button type="button" className="control live-primary" data-testid="live-retry" onMouseDown={keepFocus} onClick={onRetry}>
            {cover.action}
          </button>
        )}
        <button type="button" className="control" data-testid="live-cancel" onMouseDown={keepFocus} onClick={onBack}>
          Back to the show
        </button>
      </div>
    </div>
  );
  return (
    <div className="live-cover" data-testid={`live-${cover.kind}`} data-kind={cover.kind} data-live-control onClick={cover.kind === "asleep" ? onRetry : undefined}>
      {card}
    </div>
  );
}

function LiveCanvas({ engine }: { engine: LiveEngine }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    let asked = 0;
    let drawn = 0;
    let count = 0;
    let stopped = false;
    const draw = (blob: Blob) => {
      const ticket = ++asked;
      createImageBitmap(blob).then(
        (bitmap) => {
          if (stopped || ticket < drawn) return bitmap.close();
          drawn = ticket;
          context.drawImage(bitmap, 0, 0, element.width, element.height);
          bitmap.close();
          count++;
          element.dataset.frames = String(count);
        },
        () => {},
      );
    };
    if (engine.frame) draw(engine.frame);
    const stop = engine.onFrame(draw);
    return () => {
      stopped = true;
      stop();
    };
  }, [engine]);

  return <canvas ref={canvas} className="live-frame" data-testid="live-frame" width={VIEWPORT.width} height={VIEWPORT.height} />;
}
