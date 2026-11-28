import { useCallback, useEffect, useLayoutEffect, useRef, useState, type AnimationEvent, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { Icon } from "../Icon";
import { keepFocus } from "../player/focus";
import { useVoice } from "../voice/VoiceProvider";
import "./panel.css";

export interface PanelTab {
  id: string;
  label: ReactNode;
  content: ReactNode;
}

export type PanelState = "opening" | "open" | "closing" | "closed";

function seconds(value: string | undefined): number {
  const parsed = Number.parseFloat(value ?? "");
  return Number.isFinite(parsed) ? parsed : 0;
}

function motionMs(element: HTMLElement | null): number {
  if (!element) return 0;
  const style = getComputedStyle(element);
  const names = style.animationName.split(",").map((name) => name.trim());
  if (names.every((name) => name === "none")) return 0;
  const durations = style.animationDuration.split(",");
  const delays = style.animationDelay.split(",");
  return Math.max(...names.map((_, index) => seconds(durations[index]) + seconds(delays[index]))) * 1000;
}

function usePanelState(open: boolean, panel: RefObject<HTMLElement | null>): { state: PanelState; settle: () => void } {
  const [state, setState] = useState<PanelState>(open ? "open" : "closed");
  const [was, setWas] = useState(open);
  if (was !== open) {
    setWas(open);
    setState(open ? "opening" : "closing");
  }

  const settle = useCallback(() => setState((current) => (current === "opening" ? "open" : current === "closing" ? "closed" : current)), []);
  const moving = state === "opening" || state === "closing";
  useEffect(() => {
    if (!moving) return;
    const motion = motionMs(panel.current);
    if (motion === 0) {
      settle();
      return;
    }
    const timer = setTimeout(settle, motion * 2 + 200);
    return () => clearTimeout(timer);
  }, [moving, state, panel, settle]);

  return { state, settle };
}

interface Bar {
  left: number;
  width: number;
}

function useBar(list: RefObject<HTMLDivElement | null>, activeId: string | undefined): Bar | null {
  const [bar, setBar] = useState<Bar | null>(null);
  useLayoutEffect(() => {
    const element = list.current;
    if (!element) return;
    const measure = () => {
      const tab = element.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      if (!tab || element.offsetWidth === 0) {
        setBar(null);
        return;
      }
      const next = { left: tab.offsetLeft, width: tab.offsetWidth };
      setBar((current) => (current && current.left === next.left && current.width === next.width ? current : next));
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const tab of element.querySelectorAll('[role="tab"]')) observer.observe(tab);
    return () => observer.disconnect();
  }, [list, activeId]);
  return bar;
}

export function SidePanel({ tabs }: { tabs: PanelTab[] }) {
  const [own, setOwn] = useState(tabs[0]?.id ?? "");
  const voice = useVoice();
  const selected = voice ? (voice.panelTab ?? tabs[0]?.id ?? "") : own;
  const setSelected = voice ? voice.setPanelTab : setOwn;
  const active = tabs.find((tab) => tab.id === selected) ?? tabs[0];
  const open = voice ? voice.panelOpen : true;
  const panel = useRef<HTMLElement>(null);
  const { state, settle } = usePanelState(open, panel);
  const list = useRef<HTMLDivElement>(null);
  const bar = useBar(list, active?.id);

  const [shown, setShown] = useState(active?.id);
  const [entering, setEntering] = useState<{ id: string; from: "left" | "right" } | null>(null);
  if (active && shown !== active.id) {
    const before = tabs.findIndex((tab) => tab.id === shown);
    const after = tabs.indexOf(active);
    setShown(active.id);
    setEntering(state === "open" && before !== -1 ? { id: active.id, from: after > before ? "right" : "left" } : null);
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (tabs.length < 2 || !active || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    const index = tabs.indexOf(active);
    const next = tabs[(index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
    if (!next) return;
    setSelected(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };

  const onAnimationEnd = (event: AnimationEvent<HTMLElement>) => {
    if (event.target === event.currentTarget && event.animationName.startsWith("side-panel-")) settle();
  };

  const barStyle = bar ? ({ "--bar-left": `${bar.left}px`, "--bar-width": `${bar.width}px` } as CSSProperties) : undefined;

  return (
    <aside ref={panel} className="side-panel" id="side-panel" data-testid="side-panel" data-state={state} aria-label="Details" hidden={state === "closed"} inert={state === "closing"} onAnimationEnd={onAnimationEnd}>
      <div className="panel-head">
        <div className="panel-tabs" ref={list}>
          <div className="panel-tablist" role="tablist" aria-label="Details" onKeyDown={onKeyDown}>
            {tabs.map((tab) => {
              const current = tab.id === active?.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`tab-${tab.id}`}
                  className="panel-tab"
                  data-testid={`tab-${tab.id}`}
                  aria-selected={current}
                  aria-controls={`panel-${tab.id}`}
                  tabIndex={current ? 0 : -1}
                  onClick={() => setSelected(tab.id)}
                >
                  <span className="panel-tab-row">{tab.label}</span>
                </button>
              );
            })}
          </div>
          {bar && <span className="panel-tab-bar" style={barStyle} aria-hidden="true" />}
        </div>
        {voice && (
          <button type="button" className="icon-button panel-close" data-testid="panel-close" aria-label="Hide the panel" title="Hide the panel" onMouseDown={keepFocus} onClick={() => voice.setPanelOpen(false)}>
            <Icon name="close" />
          </button>
        )}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          className="tab-panel"
          role="tabpanel"
          id={`panel-${tab.id}`}
          aria-labelledby={`tab-${tab.id}`}
          data-testid={`panel-${tab.id}`}
          data-enter={entering?.id === tab.id ? entering.from : undefined}
          hidden={tab.id !== active?.id}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget && entering?.id === tab.id) setEntering(null);
          }}
        >
          {tab.content}
        </div>
      ))}
    </aside>
  );
}
