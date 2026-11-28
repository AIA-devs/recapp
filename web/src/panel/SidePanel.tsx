import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from "react";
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

type Side = "before" | "after";

function finite(animation: Animation): boolean {
  const end = animation.effect?.getComputedTiming().endTime;
  return typeof end === "number" && Number.isFinite(end);
}

function motionOf(elements: (Element | null | undefined)[]): Animation[] {
  return elements.flatMap((element) => (element && typeof element.getAnimations === "function" ? element.getAnimations() : [])).filter(finite);
}

function afterMotion(elements: (Element | null | undefined)[], done: () => void): () => void {
  let current = true;
  const finish = () => {
    if (current) done();
  };
  const motion = motionOf(elements);
  if (motion.length === 0) finish();
  else void Promise.allSettled(motion.map((animation) => animation.finished)).then(finish);
  return () => {
    current = false;
  };
}

function usePanelState(open: boolean, panel: RefObject<HTMLElement | null>): PanelState {
  const [state, setState] = useState<PanelState>(open ? "open" : "closed");
  const [was, setWas] = useState(open);
  if (was !== open) {
    setWas(open);
    setState(open ? "opening" : "closing");
  }

  useEffect(() => {
    if (state !== "opening" && state !== "closing") return;
    const element = panel.current;
    return afterMotion([element, element?.parentElement, ...(element ? Array.from(element.children) : [])], () => setState(state === "opening" ? "open" : "closed"));
  }, [state, panel]);

  return state;
}

interface Bar {
  start: number;
  end: number;
  direction: "forward" | "back";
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
      const start = tab.offsetLeft;
      const end = tab.offsetLeft + tab.offsetWidth;
      setBar((current) => {
        if (current && current.start === start && current.end === end) return current;
        return { start, end, direction: current && start < current.start ? "back" : "forward" };
      });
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
  const state = usePanelState(open, panel);
  const list = useRef<HTMLDivElement>(null);
  const bar = useBar(list, active?.id);

  const [shown, setShown] = useState(active?.id);
  const [leaving, setLeaving] = useState<{ id: string; side: Side } | null>(null);
  if (active && shown !== active.id) {
    const before = tabs.findIndex((tab) => tab.id === shown);
    const after = tabs.indexOf(active);
    setShown(active.id);
    setLeaving(state === "open" && shown !== undefined && before !== -1 ? { id: shown, side: before < after ? "before" : "after" } : null);
  }
  if (leaving && state !== "open" && state !== "opening") setLeaving(null);

  useEffect(() => {
    if (!leaving) return;
    return afterMotion([document.getElementById(`panel-${leaving.id}`)], () => setLeaving(null));
  }, [leaving]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (tabs.length < 2 || !active || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
    event.preventDefault();
    const index = tabs.indexOf(active);
    const next = tabs[(index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length];
    if (!next) return;
    setSelected(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };

  const activeIndex = active ? tabs.indexOf(active) : -1;
  const barStyle = bar ? ({ "--panel-bar-start": `${bar.start}px`, "--panel-bar-end": `${bar.end}px` } as CSSProperties) : undefined;

  return (
    <aside ref={panel} className="side-panel" id="side-panel" data-testid="side-panel" data-state={state} aria-label="Details" hidden={state === "closed"} inert={state === "closing"}>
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
          {bar && <span className="panel-tab-bar" data-direction={bar.direction} style={barStyle} aria-hidden="true" />}
        </div>
        {voice && (
          <button type="button" className="icon-button panel-close" data-testid="panel-close" aria-label="Hide the panel" title="Hide the panel" onMouseDown={keepFocus} onClick={() => voice.setPanelOpen(false)}>
            <Icon name="close" />
          </button>
        )}
      </div>
      <div className="panel-body">
        {tabs.map((tab, index) => {
          const current = tab.id === active?.id;
          const going = tab.id === leaving?.id;
          return (
            <div
              key={tab.id}
              className="tab-panel"
              role="tabpanel"
              id={`panel-${tab.id}`}
              aria-labelledby={`tab-${tab.id}`}
              data-testid={`panel-${tab.id}`}
              data-place={current ? "current" : index < activeIndex ? "before" : "after"}
              data-from={current && leaving ? (leaving.side === "before" ? "after" : "before") : undefined}
              hidden={!current && !going}
              inert={going}
            >
              {tab.content}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
