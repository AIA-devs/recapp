import { useEffect, useMemo, useRef, useState } from "react";
import { formatHash } from "../data/address";
import { checkEntry } from "../data/check";
import type { SceneEntry } from "../data/scenes";
import type { MountedVisual, Scheme } from "../product/library";
import { VisualView, type Skin, type VisualSource } from "../product/VisualView";
import { useLibrary } from "../player/useLibrary";
import { useTransport, useTransportVersion } from "../player/useTransport";
import { linkTo } from "../state/route";
import { copyText } from "../ui/copy";
import { ReplayIcon } from "../ui/icons";

function useNear(margin: string): [React.RefObject<HTMLElement | null>, boolean] {
  const element = useRef<HTMLElement | null>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const target = element.current;
    if (!target) return;
    const observer = new IntersectionObserver((entries) => setNear(entries.some((entry) => entry.isIntersecting)), { rootMargin: margin });
    observer.observe(target);
    return () => observer.disconnect();
  }, [margin]);
  return [element, near];
}

export interface TileSettings {
  skin: Skin;
  motion: "full" | "reduced";
  rate: number;
}

function TileStage({ entry, scheme, settings, play, still, onState }: { entry: SceneEntry; scheme: Scheme; settings: TileSettings; play: boolean; still: boolean; onState?: (state: { step: number; steps: number; replay: () => void } | null) => void }) {
  const libraryState = useLibrary();
  const library = libraryState.status === "ready" ? libraryState.library : null;
  const check = useMemo(() => (library ? checkEntry(library, entry) : null), [library, entry]);
  const source = useMemo<VisualSource | null>(() => (check && check.embed !== "none" ? { visual: entry.visual, input: entry.input, embed: check.embed } : null), [check, entry]);
  const [mounted, setMounted] = useState<MountedVisual | null>(null);
  const transport = useTransport(mounted, !still, !still, entry.hold ?? 800);
  const version = useTransportVersion(transport);
  const motion = entry.motion ?? settings.motion;
  const onStateRef = useRef(onState);
  onStateRef.current = onState;

  useEffect(() => {
    if (mounted) mounted.viz.setMotion(motion);
  }, [mounted, motion]);

  useEffect(() => {
    if (transport && transport.rate !== settings.rate) transport.setRate(settings.rate);
  }, [transport, settings.rate]);

  useEffect(() => {
    if (!transport) return;
    if (still) transport.settle(entry.showStep ?? transport.last);
    else if (play) transport.play();
    else transport.pause();
  }, [transport, still, play, entry.showStep, motion]);

  useEffect(() => {
    if (!transport) {
      onStateRef.current?.(null);
      return;
    }
    onStateRef.current?.({
      step: transport.step,
      steps: transport.steps.length,
      replay: () => {
        transport.settle(-1);
        transport.play();
      },
    });
  }, [transport, version]);

  if (!source) return <figure className="visual" data-state={check ? "failed" : "loading"} />;
  return <VisualView source={source} scheme={scheme} skin={settings.skin} onMounted={setMounted} />;
}

export function AnimationTile({ entry, scheme, settings, loop, highlighted }: { entry: SceneEntry; scheme: Scheme; settings: TileSettings; loop: boolean; highlighted: boolean }) {
  const [element, near] = useNear("200px");
  const [hover, setHover] = useState(false);
  const [state, setState] = useState<{ step: number; steps: number; replay: () => void } | null>(null);
  const [copied, setCopied] = useState(false);
  const ref = `${entry.number ?? ""} ${entry.id}`.trim();
  const route = { page: "scene" as const, path: entry.id, query: {} };

  useEffect(() => {
    if (highlighted) element.current?.scrollIntoView({ block: "center" });
  }, [highlighted, element]);

  return (
    <article className="tile" data-highlighted={highlighted || undefined} id={entry.id} ref={element} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} data-testid="tile">
      <header className="tile-head">
        <span className="tile-number">{entry.number}</span>
        <h3>{entry.title}</h3>
        <span className="spacer" />
        <span className="tile-address">{entry.id}</span>
      </header>
      <div className="tile-stage">{near && <TileStage entry={entry} scheme={scheme} settings={settings} play={loop || hover} still={false} onState={setState} />}</div>
      <p className="tile-note">{entry.note}</p>
      <footer className="tile-foot">
        <button type="button" className="ghost icon" disabled={!state} onClick={() => state?.replay()} title="Play it again from the start">
          <ReplayIcon /> Again
        </button>
        <span className="tile-step">{state ? (state.step < 0 ? "before" : `step ${String(state.step + 1)}/${String(state.steps)}`) : ""}</span>
        <span className="spacer" />
        <button
          type="button"
          className="ghost"
          title="Copy its number, its address and a link"
          onClick={() => {
            void copyText(`${ref}  ${linkTo(route)}`).then((done) => {
              setCopied(done);
              window.setTimeout(() => setCopied(false), 1500);
            });
          }}
        >
          {copied ? "Copied" : "Copy ref"}
        </button>
        <a className="ghost link" href={formatHash(route)} title="Open it in the player, with the time slider">
          Open
        </a>
      </footer>
    </article>
  );
}

export function SignSheet({ entry, schemes, settings, highlighted }: { entry: SceneEntry; schemes: readonly Scheme[]; settings: TileSettings; highlighted: boolean }) {
  const [element, near] = useNear("400px");
  const ref = `${entry.number ?? ""} ${entry.id}`.trim();
  const route = { page: "scene" as const, path: entry.id, query: {} };

  useEffect(() => {
    if (highlighted) element.current?.scrollIntoView({ block: "start" });
  }, [highlighted, element]);

  return (
    <article className="sheet" data-highlighted={highlighted || undefined} id={entry.id} ref={element} data-testid="sheet">
      <header className="tile-head">
        <span className="tile-number">{entry.number}</span>
        <h3>{entry.title}</h3>
        <span className="spacer" />
        <button type="button" className="ghost" onClick={() => void copyText(`${ref}  ${linkTo(route)}`)} title="Copy its number, its address and a link">
          {ref}
        </button>
        <a className="ghost link" href={formatHash(route)} title="Open it in the player">
          Open
        </a>
      </header>
      <p className="tile-note">{entry.note}</p>
      <div className="sheet-stages" data-count={schemes.length}>
        {schemes.map((scheme) => (
          <div key={scheme} className="sheet-stage" data-scheme={scheme}>
            <span className="sheet-theme">{scheme}</span>
            {near && <TileStage entry={entry} scheme={scheme} settings={settings} play={false} still />}
          </div>
        ))}
      </div>
    </article>
  );
}
