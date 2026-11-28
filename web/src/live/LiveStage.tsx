import { useEffect, useRef, useState, useSyncExternalStore, type ClipboardEvent, type CompositionEvent, type FormEvent, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { isEscapeTwice, planPress, planTyped, pointerMessage, textMessages, TouchGesture, wheelMessage, type KeyMessage, type KeyPressLike } from "../../../src/live-stage/messages.js";
import { COPY_RING_MS, copyCursorAt, drawnCursor, EMBED_OFF, embedPill, frameScale, listedAt, listPlace, productAddress, shownLive, type CopyCursor, type DrawnCursor, type DrawnList, type EmbedState } from "../../../src/live-stage/embed.js";
import { scaleOf, toPage, type PagePoint } from "../../../src/live-stage/point.js";
import { stageView, type Cover, type Pill, type Toast } from "../../../src/live-stage/view.js";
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
import { useLiveEngine, useStage } from "./LiveProvider";
import { beforeLooks } from "./looks";
import "./live.css";

const CONTROL = "[data-live-control]";
const KEEP_KEYS_WHEN_SEEN = 0.25;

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
    isComposing: event.nativeEvent.isComposing || event.keyCode === 229,
  };
}

function fromControl(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(CONTROL) !== null;
}

function pageAt(element: HTMLElement, clientX: number, clientY: number): PagePoint | null {
  return toPage(clientX, clientY, element.getBoundingClientRect(), VIEWPORT);
}

function byTouch(event: MouseEvent): boolean {
  return (event.nativeEvent as { pointerType?: string }).pointerType === "touch";
}

function noSubscription(): () => void {
  return () => {};
}

function embedOff(): EmbedState {
  return EMBED_OFF;
}

function LiveBrowser({ engine, frame, viewport, images }: StageProps & { engine: LiveEngine }) {
  const stage = useStage(engine);
  const controls = useShowControls();
  const returnToShow = useReturnToShow();
  const surface = useRef<HTMLDivElement>(null);
  const keyboard = useRef<HTMLTextAreaElement>(null);
  const gesture = useRef<{ id: number; gesture: TouchGesture } | null>(null);
  const buttons = useRef(new Map<number, number>());
  const keys = useRef(new Map<string, KeyMessage>());
  const lastEscape = useRef<number | null>(null);
  const composing = useRef(false);
  const composed = useRef<string | null>(null);
  const moving = useRef<{ at: PagePoint; frame: number } | null>(null);
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const embed = engine.embed;
  const embedState = useSyncExternalStore(embed?.subscribe ?? noSubscription, embed?.getState ?? embedOff);
  const framed = embedState.control;
  const handed = framed || embedState.waiting;
  const realShown = embed !== null && shownLive(embedState, stage.mode);

  const mode = stage.mode;
  const streamed = mode === "live";
  const onLive = streamed || handed;
  const taking = mode === "going" || mode === "live";
  const captured = focused && taking;
  const view = stageView(stage, engine.steps, dismissed);
  const segment = controls?.show.timeline.segments[frame.segmentIndex] ?? null;
  const own = frame.acting ? (segment?.snapshotId ?? null) : null;
  const drawn: DrawnCursor | null = realShown
    ? drawnCursor({
        acting: frame.acting,
        progress: frame.progress,
        action: controls?.show.points[frame.pointIndex]?.beats[frame.beatIndex]?.action ?? "",
        step: own,
        aim: embedState.aim,
        aiming: embedState.aiming,
        rest: embedState.rest,
        recorded: { cursor: frame.cursor, ring: frame.ring },
        page: VIEWPORT,
      })
    : null;
  const aimed = realShown && frame.target !== null && embedState.aim !== null && embedState.aim.snapshotId === own ? embedState.aim : null;
  const stepAction = controls?.show.points[frame.pointIndex]?.beats[frame.beatIndex]?.action ?? "";
  const showList = realShown && frame.acting && stepAction === "select" && embedState.aim?.snapshotId === own && embedState.aim.options ? listedAt(embedState.aim, frame.progress, VIEWPORT).list : null;
  const drawnList = framed ? embedState.list : showList;
  const framePill = embed ? embedPill(embedState, stage.mode) : null;
  const pill: Pill | null = framePill ? { ...framePill, action: "open" } : view.pill;

  useEffect(() => {
    if (captured && controls) return controls.suspendKeys();
  }, [captured, controls]);

  useEffect(() => {
    if (!taking) keyboard.current?.blur();
  }, [taking]);

  const show = controls?.show ?? null;
  useEffect(() => {
    if (!show || !images.ready) return;
    let current = true;
    void beforeLooks(show, images.urls).then((looks) => {
      if (current) engine.setLooks(looks);
    });
    return () => {
      current = false;
    };
  }, [engine, show, images.ready, images.urls]);

  useEffect(() => {
    const element = surface.current;
    if (!element || !embed || typeof ResizeObserver === "undefined") return;
    const measure = () => setScale(frameScale({ width: element.clientWidth, height: element.clientHeight }, VIEWPORT));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [embed]);

  useEffect(() => {
    const element = surface.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.intersectionRatio < KEEP_KEYS_WHEN_SEEN) keyboard.current?.blur();
      },
      { threshold: [0, KEEP_KEYS_WHEN_SEEN, 1] },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      if (engine.getState().mode !== "live" || event.ctrlKey || fromControl(event.target)) return;
      const at = pageAt(element, event.clientX, event.clientY);
      if (!at?.inside) return;
      event.preventDefault();
      const message = wheelMessage(at, event, VIEWPORT);
      if (message) engine.input([message]);
    };
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => element.removeEventListener("wheel", onWheel);
  }, [engine]);

  useEffect(() => {
    const element = surface.current;
    if (!element) return;
    const onTouchEnd = (event: TouchEvent) => {
      if (event.cancelable && !fromControl(event.target)) event.preventDefault();
    };
    element.addEventListener("touchend", onTouchEnd, { passive: false });
    return () => element.removeEventListener("touchend", onTouchEnd);
  }, []);

  useEffect(
    () => () => {
      if (moving.current) cancelAnimationFrame(moving.current.frame);
    },
    [],
  );

  const take = () => keyboard.current?.focus({ preventScroll: true });
  const giveBack = () => keyboard.current?.blur();

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (fromControl(event.target) || engine.getState().mode === "returning") return;
    if (engine.getState().mode === "show" && engine.takeControl()) {
      event.preventDefault();
      giveBack();
      return;
    }
    const at = pageAt(event.currentTarget, event.clientX, event.clientY);
    if (!at?.inside) return;
    if (event.pointerType === "touch") {
      if (gesture.current) {
        gesture.current = null;
        return;
      }
      const rect = event.currentTarget.getBoundingClientRect();
      gesture.current = { id: event.pointerId, gesture: new TouchGesture(event.clientX, event.clientY, at, scaleOf(rect, VIEWPORT)) };
      return;
    }
    event.preventDefault();
    take();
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

  const release = (event: PointerEvent<HTMLDivElement>) => {
    const button = buttons.current.get(event.pointerId);
    if (button === undefined) return;
    buttons.current.delete(event.pointerId);
    const at = pageAt(event.currentTarget, event.clientX, event.clientY);
    if (moving.current) {
      cancelAnimationFrame(moving.current.frame);
      moving.current = null;
    }
    if (at) engine.input([pointerMessage("up", at, button)]);
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const touch = gesture.current;
    if (touch && touch.id === event.pointerId) {
      gesture.current = null;
      engine.input(touch.gesture.end());
      return;
    }
    release(event);
  };

  const onPointerCancel = (event: PointerEvent<HTMLDivElement>) => {
    if (gesture.current?.id === event.pointerId) gesture.current = null;
    release(event);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (!taking) return;
    const press = pressOf(event);
    const now = performance.now();
    if (isEscapeTwice(press, lastEscape.current, now)) {
      event.preventDefault();
      lastEscape.current = null;
      giveBack();
      return;
    }
    lastEscape.current = press.key === "Escape" ? now : null;
    if (composing.current) return;
    const plan = planPress(press, "down");
    if (plan.kind !== "send") return;
    event.preventDefault();
    keys.current.set(press.code || press.key, plan.message);
    engine.input([plan.message]);
  };

  const onKeyUp = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const id = event.code || event.key;
    if (!taking || !keys.current.has(id)) return;
    const plan = planPress(pressOf(event), "up");
    if (plan.kind !== "send") return;
    event.preventDefault();
    keys.current.delete(id);
    engine.input([plan.message]);
  };

  const clear = () => {
    if (keyboard.current) keyboard.current.value = "";
  };

  const onInput = (event: FormEvent<HTMLTextAreaElement>) => {
    const native = event.nativeEvent as InputEvent;
    if (composing.current || native.isComposing) return;
    const just = composed.current;
    composed.current = null;
    clear();
    if (!taking || (just !== null && native.data === just)) return;
    engine.input(planTyped({ inputType: native.inputType, data: native.data }));
  };

  const onCompositionEnd = (event: CompositionEvent<HTMLTextAreaElement>) => {
    composing.current = false;
    const text = event.data;
    composed.current = text;
    setTimeout(() => {
      if (composed.current === text) composed.current = null;
    });
    clear();
    if (taking && text) engine.input(textMessages(text));
  };

  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
    event.preventDefault();
    if (taking) engine.input(textMessages(event.clipboardData.getData("text/plain")));
  };

  const onBlur = () => {
    setFocused(false);
    composing.current = false;
    clear();
    const held = [...keys.current.values()];
    keys.current.clear();
    engine.input(held.map((message) => ({ ...message, action: "up" as const })));
  };

  const back = () => (handed ? engine.giveBack() : engine.dispatch({ type: "back" }));
  const retry = () => engine.dispatch({ type: "retry" });
  const dismiss = (toast: Toast) => (toast.kind === "warning" ? setDismissed(toast.text) : engine.dispatch({ type: "dismiss" }));
  const onPill = (pill: Pill, event: MouseEvent) => {
    if (engine.getState().mode === "show" && engine.takeControl()) return;
    engine.dispatch({ type: pill.action === "show" ? "showLive" : "open" });
    if (!byTouch(event)) take();
  };

  const address = handed ? productAddress(embedState.place, stage.status?.url ?? (frame.address || null)) : streamed ? (stage.status?.url ?? "") : frame.address;
  const returnAt = returnToShow?.at ?? null;

  return (
    <BrowserFrame
      address={address}
      live={onLive}
      before={onLive ? <LiveMarker /> : null}
      after={
        onLive ? (
          <span className="live-actions">
            {streamed && <KeysChip captured={captured} onTake={take} onGiveBack={giveBack} />}
            {(handed || view.back === "header") && (
              <button type="button" className="live-back" data-testid="back-to-show" title="Back to the show, from the moment you left it" onMouseDown={keepFocus} onClick={back}>
                <Icon name="arrow-left" />
                <span className="live-wide">Back to the show{returnAt === null ? "" : ` at ${clock(returnAt)}`}</span>
                <span className="live-narrow">Show</span>
              </button>
            )}
          </span>
        ) : (
          pill && <LivePill pill={pill} onClick={onPill} />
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
        data-framed={framed || undefined}
        data-embed={embed ? embedState.frame : undefined}
        data-in-step={embedState.inStep || undefined}
        data-shown={realShown ? "frame" : undefined}
        data-embed-waiting={embedState.waiting || undefined}
        role="application"
        aria-label={framed ? "The live product in a frame" : streamed ? "The live product. Clicks go to it, and keys once you click into it." : "The show. Click the page to use the live product."}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onLostPointerCapture={release}
        onContextMenu={(event) => event.preventDefault()}
      >
        {embed && embedState.offered && embedState.frame !== "none" && (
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
        <textarea
          ref={keyboard}
          className="live-keyboard"
          data-testid="live-keyboard"
          aria-label="Keys for the live product"
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          tabIndex={-1}
          onKeyDown={onKeyDown}
          onKeyUp={onKeyUp}
          onInput={onInput}
          onCompositionStart={() => {
            composing.current = true;
          }}
          onCompositionEnd={onCompositionEnd}
          onPaste={onPaste}
          onFocus={() => setFocused(true)}
          onBlur={onBlur}
        />
        <SnapshotScreen frame={frame} viewport={viewport} images={images} />
        {streamed && <LiveCanvas engine={engine} />}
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
        {view.banner && (
          <div className="live-banner" data-testid="live-banner" data-kind={view.banner.kind} role="status">
            <span className="spinner" aria-hidden="true" />
            <span>{view.banner.text}</span>
          </div>
        )}
        {embedState.ended !== null && !handed && stage.mode === "show" && (
          <div className="live-banner live-ended" data-testid="live-embed-ended" data-kind="bad" data-live-control role="status">
            <span>{embedState.ended}</span>
            <button type="button" className="live-back" data-testid="live-embed-back" onMouseDown={keepFocus} onClick={() => engine.giveBack()}>
              <Icon name="arrow-left" />
              <span>Back to the show{returnAt === null ? "" : ` at ${clock(returnAt)}`}</span>
            </button>
          </div>
        )}
        {embedState.waiting && (
          <div className="live-banner" data-testid="live-embed-waiting" data-kind="busy" role="status">
            <span className="spinner" aria-hidden="true" />
            <span>Bringing the live page to this moment of the show…</span>
          </div>
        )}
        {(view.toasts.length > 0 || (framed && embedState.note !== null && embedState.note !== dismissed)) && (
          <div className="live-toasts" data-live-control>
            {framed && embedState.note !== null && embedState.note !== dismissed && (
              <div className="live-toast" data-testid="live-embed-note" data-kind="warning" role="status">
                <span className="live-toast-text" title={embedState.note}>
                  {embedState.note}
                </span>
                <button type="button" className="live-close" aria-label="Dismiss" title="Dismiss" onMouseDown={keepFocus} onClick={() => setDismissed(embedState.note)}>
                  <Icon name="close" />
                </button>
              </div>
            )}
            {view.toasts.map((toast) => (
              <div key={toast.kind} className="live-toast" data-testid={`live-${toast.kind}`} data-kind={toast.kind} role="status">
                <span className="live-toast-text" title={toast.text}>
                  {toast.text}
                </span>
                <button type="button" className="live-close" aria-label="Dismiss" title="Dismiss" onMouseDown={keepFocus} onClick={() => dismiss(toast)}>
                  <Icon name="close" />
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

function LiveMarker() {
  return (
    <span className="live-marker" data-testid="live-marker" title="This is the real product, not the show">
      <i className="live-dot" aria-hidden="true" />
      Live
      <span className="live-long live-marker-note">· the real product</span>
    </span>
  );
}

function KeysChip({ captured, onTake, onGiveBack }: { captured: boolean; onTake: () => void; onGiveBack: () => void }) {
  const label = captured ? "Your keys go to the page. Press Esc twice, or click here, to give them back to the show" : "Type into the page";
  return (
    <button type="button" className="live-keys" data-testid="live-keys" data-captured={captured || undefined} aria-label={label} title={label} onMouseDown={keepFocus} onClick={captured ? onGiveBack : onTake}>
      <Icon name="keyboard" />
      <span className="live-long">{captured ? "Keys go to the page · Esc Esc to stop" : "Type into the page"}</span>
      <span className="live-medium">{captured ? "Esc Esc" : "Type"}</span>
    </button>
  );
}

function LivePill({ pill, onClick }: { pill: Pill; onClick: (pill: Pill, event: MouseEvent) => void }) {
  const content = (
    <>
      <i className="live-dot" aria-hidden="true" />
      <span className="live-wide live-pill-text">{pill.text}</span>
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
    <button type="button" className="live-pill" data-testid="live-pill" data-tone={pill.tone} data-action={pill.action} title={pill.title} onMouseDown={keepFocus} onClick={(event) => onClick(pill, event)}>
      {content}
    </button>
  );
}

function LiveCover({ cover, onRetry, onBack }: { cover: Cover; onRetry: () => void; onBack: () => void }) {
  const busy = cover.kind === "going";
  return (
    <div className="live-cover" data-testid={`live-${cover.kind}`} data-kind={cover.kind} data-live-control onClick={cover.kind === "asleep" ? onRetry : undefined}>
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
    </div>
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

function LiveCanvas({ engine }: { engine: LiveEngine }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    let request = 0;
    let decoding = false;
    let again = false;
    let stopped = false;
    let count = 0;
    let drawn: Blob | null = null;
    const schedule = () => {
      if (request === 0 && !stopped) request = requestAnimationFrame(() => void draw());
    };
    const draw = async (): Promise<void> => {
      request = 0;
      if (decoding) {
        again = true;
        return;
      }
      const blob = engine.frame;
      if (stopped || !blob || blob === drawn) return;
      decoding = true;
      const bitmap = await createImageBitmap(blob).catch(() => null);
      drawn = blob;
      decoding = false;
      if (bitmap && !stopped) {
        context.drawImage(bitmap, 0, 0, element.width, element.height);
        count++;
        element.dataset.frames = String(count);
      }
      bitmap?.close();
      if (again) {
        again = false;
        schedule();
      }
    };
    schedule();
    const stop = engine.onFrame(schedule);
    return () => {
      stopped = true;
      stop();
      if (request !== 0) cancelAnimationFrame(request);
    };
  }, [engine]);

  return <canvas ref={canvas} className="live-frame" data-testid="live-frame" width={VIEWPORT.width} height={VIEWPORT.height} />;
}
