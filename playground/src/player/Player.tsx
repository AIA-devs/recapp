import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AgentShows } from "../ask/AgentShows";
import { AskBox } from "../ask/AskBox";
import { questionFor } from "../ask/question";
import { formatRef, routeOfRef, type Ref } from "../data/address";
import { checkEntry, type EntryCheck } from "../data/check";
import type { SceneEntry } from "../data/scenes";
import type { LibraryPlace, LibrarySelection, MountedVisual } from "../product/library";
import { PlayerTop } from "../product/PlayerTop";
import { BrowserFrame, Stage, VIEWPORT } from "../product/Stage";
import { VisualView, type VisualSource } from "../product/VisualView";
import { linkTo, replaceQuietly } from "../state/route";
import { setView, useView } from "../state/view";
import { PHONE, viewQuery } from "../state/viewParams";
import { copyText } from "../ui/copy";
import { Segmented } from "../ui/Segmented";
import { DetailsPanel } from "./DetailsPanel";
import { Controls, Scrubber, StepStrip } from "./parts";
import { SIZE_CHOICES } from "./sizes";
import { useLibrary } from "./useLibrary";
import { useTransport, useTransportVersion } from "./useTransport";

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
}

function Unavailable({ check, loading, failed }: { check: EntryCheck | null; loading: boolean; failed: string | null }) {
  return (
    <figure className="visual" data-testid="visual" data-state={loading ? "loading" : "failed"}>
      <div className="visual-problem">
        {loading && <p>Loading the library…</p>}
        {failed && <p>The library could not be loaded from /lib/visuals.js: {failed}</p>}
        {check && (
          <>
            <p className="strong">{check.reason}</p>
            <ul>
              {check.issues.slice(0, 8).map((issue, index) => (
                <li key={index}>
                  <code>{issue.path || "(root)"}</code> {issue.message} {issue.hint}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </figure>
  );
}

export function Player({ entry, start }: { entry: SceneEntry; start: Ref | null }) {
  const view = useView();
  const libraryState = useLibrary();
  const library = libraryState.status === "ready" ? libraryState.library : null;
  const check = useMemo(() => (library ? checkEntry(library, entry) : null), [library, entry]);
  const source = useMemo<VisualSource | null>(() => (check && check.embed !== "none" ? { visual: entry.visual, input: entry.input, embed: check.embed } : null), [check, entry]);
  const [mounted, setMounted] = useState<MountedVisual | null>(null);
  const transport = useTransport(mounted, view.autoplay);
  const version = useTransportVersion(transport);
  const [action, setAction] = useState<string | null>(null);
  const [selected, setSelected] = useState<LibrarySelection | null>(null);
  const [place, setPlace] = useState<LibraryPlace | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [canvas, setCanvas] = useState<{ width: number; height: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const motion = entry.motion ?? view.motion;
  const transportRef = useRef(transport);
  transportRef.current = transport;
  const pause = useCallback(() => transportRef.current?.pause(), []);
  const question = useMemo(() => questionFor(selected), [selected]);
  const closeQuestion = useCallback(() => {
    setSelected(null);
    try {
      mounted?.viz.clearSelection();
    } catch {
      return;
    }
  }, [mounted]);

  const step = transport ? transport.step : -1;
  const steps = transport ? transport.steps : [];
  const playing = transport ? transport.playing : false;
  const info = step >= 0 ? steps[step] : undefined;

  useEffect(() => {
    if (!transport) return;
    const wanted = start && start.scene === entry.id && start.step > 0 ? start : null;
    const index = wanted ? Math.min(wanted.step, transport.steps.length) - 1 : (entry.showStep ?? -1);
    transport.settle(index);
    if (wanted && wanted.ms !== null && index >= 0) transport.seek(wanted.ms);
    setAction(wanted?.action ?? null);
  }, [transport, start, entry]);

  useEffect(() => {
    if (!mounted) return;
    mounted.viz.setMotion(motion);
    if (transport && !transport.playing && transport.step >= 0) transport.seek(transport.time());
  }, [mounted, transport, motion]);

  useEffect(() => {
    if (transport && transport.rate !== view.rate) transport.setRate(view.rate);
  }, [transport, view.rate]);

  useEffect(() => {
    setSelected(null);
  }, [step]);

  useEffect(() => {
    if (!transport) return;
    replaceQuietly(routeOfRef({ scene: entry.id, step: transport.step + 1, ms: null, action: null }));
  }, [transport, version, entry.id]);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const measure = () => {
      const target = element.querySelector(".visual-canvas") ?? element.querySelector(".visual");
      if (!target) return setCanvas(null);
      const rect = target.getBoundingClientRect();
      setCanvas((before) => (before && before.width === Math.round(rect.width) && before.height === Math.round(rect.height) ? before : { width: Math.round(rect.width), height: Math.round(rect.height) }));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    const target = element.querySelector(".visual");
    if (target) observer.observe(target);
    measure();
    return () => observer.disconnect();
  }, [source, view.layout, view.size, view.list, view.panel]);

  const currentRef = useCallback(
    (withTime: boolean): Ref => ({ scene: entry.id, step: (transport?.step ?? -1) + 1, ms: withTime && transport && transport.step >= 0 ? Math.round(transport.time()) : null, action }),
    [entry.id, transport, action],
  );

  const copy = useCallback(async () => {
    const ref = currentRef(true);
    const text = `${formatRef(ref)}  ${linkTo(routeOfRef(ref, viewQuery(view)))}`;
    const done = await copyText(text);
    setCopied(done ? text : `Could not copy. Select it here: ${text}`);
    window.setTimeout(() => setCopied(null), done ? 2500 : 12000);
  }, [currentRef, view]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!transport || event.defaultPrevented || isTyping(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === "Escape" && question) closeQuestion();
      else if (event.key === " ") transport.toggle();
      else if (event.key === "ArrowRight" && event.shiftKey) transport.settle(transport.step + 1);
      else if (event.key === "ArrowRight") transport.next();
      else if (event.key === "ArrowLeft") transport.back();
      else if (event.key === "Home") transport.settle(-1);
      else if (event.key === "r" || event.key === "R") transport.replay();
      else if (event.key === "c" || event.key === "C") void copy();
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [transport, copy, question, closeQuestion]);

  const phone = view.size === "phone";
  const say = info?.say ?? null;

  return (
    <div className="scene-page">
      <section className="scene-main">
        <header className="player-bar">
          <button type="button" className="ghost" aria-pressed={view.list} onClick={() => setView({ list: !view.list })} title="Show or hide the list of scenes">
            List
          </button>
          <div className="player-title">
            <span className="player-ref" data-testid="ref" title="The address of what is on screen. Say it in the chat.">
              {entry.number && <b>{entry.number} </b>}
              {formatRef({ scene: entry.id, step: step + 1, ms: null, action })}
            </span>
            <span className="player-name">{entry.title}</span>
          </div>
          <button type="button" className="ghost accent" onClick={() => void copy()} title="Copy the address with the moment of time, and a link that opens it (C)" data-testid="copy">
            Copy ref and link
          </button>
          <span className="spacer" />
          <span className="player-size" title="The size of the visual's container, as the library sees it">
            {canvas ? `${String(canvas.width)}×${String(canvas.height)}` : ""}
          </span>
          <Segmented label="Size of the stage" value={view.size} choices={SIZE_CHOICES} onChange={(size) => setView({ size })} />
          <button type="button" className="ghost" aria-pressed={view.panel} onClick={() => setView({ panel: !view.panel })} title="Show or hide the details panel. It is as wide as the product's side panel.">
            Panel
          </button>
        </header>
        {copied && (
          <p className="toast" role="status" data-testid="copied">
            {copied.startsWith("Could not") ? copied : `Copied: ${copied}`}
          </p>
        )}
        <section className="player" data-testid="player" data-step={step} data-playing={playing || undefined} aria-label="Scene">
          <div className="stage-box" data-size={view.size} ref={box}>
            <PlayerTop size={view.size} ratio={VIEWPORT.width / VIEWPORT.height}>
              <Stage
                layout={view.layout}
                viewport={VIEWPORT}
                phoneHeight={phone ? PHONE.height : undefined}
                screen={
                  <BrowserFrame address="the product, open in a browser">
                    <div className="screen">
                      <div className="screen-placeholder">The product page is shown here in the show.</div>
                    </div>
                  </BrowserFrame>
                }
                side={source ? <VisualView key={entry.id} source={source} scheme={view.scheme} skin={view.skin} onMounted={setMounted} onSelect={setSelected} onInteract={pause} onPlace={setPlace} /> : <Unavailable check={check} loading={libraryState.status === "loading"} failed={libraryState.status === "failed" ? libraryState.reason : null} />}
              />
            </PlayerTop>
          </div>
          <div className="captions">
            {question ? (
              <AskBox key={question.id} question={question} onClose={closeQuestion} />
            ) : (
              <p className="caption" data-testid="say" data-empty={say ? undefined : ""}>
                {say ?? (step < 0 ? "Before the first step." : "This step has no narration.")}
              </p>
            )}
          </div>
          <p className="place-line" title="Where the viewer is inside the picture, as the library tells the product. The product sends it with a question.">
            {place && <span data-testid="place">{place.text}</span>}
          </p>
          {library && mounted && entry.visual && <AgentShows key={entry.id} library={library} visual={entry.visual} mounted={mounted} step={step} onShow={pause} />}
          <StepStrip transport={transport} steps={steps} step={step} />
          <Scrubber transport={transport} step={step} />
          <Controls transport={transport} step={step} playing={playing} autoplay={view.autoplay} rate={view.rate} onAutoplay={(autoplay) => setView({ autoplay })} onRate={(rate) => setView({ rate })}>
            <Segmented
              label="Stage"
              value={view.layout}
              choices={[
                { value: "diagram", label: "Whole stage", title: "The visual fills the stage, as in a point told only by a visual" },
                { value: "split", label: "Beside browser", title: "The visual beside the browser frame, as in a point that also shows the product" },
              ]}
              onChange={(layout) => setView({ layout })}
            />
          </Controls>
        </section>
      </section>
      {view.panel && <DetailsPanel entry={entry} check={check} transport={transport} step={step} action={action} selected={selected} onAction={setAction} />}
    </div>
  );
}
