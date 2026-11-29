import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { INTRO_FADE_MS, type IntroPiece, type IntroView } from "../../../src/player/intro.js";
import type { LoadingView } from "../../../src/player/loading.js";
import { percent } from "../format";
import { keepFocus } from "./focus";

export function Pieces({ pieces }: { pieces: IntroPiece[] }) {
  return (
    <>
      {pieces.map((piece, index) =>
        piece.mark ? (
          <span key={index} className="intro-mark">
            {piece.text}
          </span>
        ) : (
          <span key={index}>{piece.text}</span>
        ),
      )}
    </>
  );
}

export function only(action: () => void) {
  return (event: MouseEvent) => {
    event.stopPropagation();
    action();
  };
}

export function IntroScreen({ view, loading, paused = false, side = null, onToggle, onSkip }: { view: IntroView; loading: LoadingView | null; paused?: boolean; side?: ReactNode; onToggle: () => void; onSkip: () => void }) {
  const last = useRef(view);
  if (view.shown) last.current = view;
  const [wasShown, setWasShown] = useState(view.shown);
  const [leaving, setLeaving] = useState(false);
  if (wasShown !== view.shown) {
    setWasShown(view.shown);
    setLeaving(!view.shown);
  }
  useEffect(() => {
    if (!leaving) return;
    const timer = setTimeout(() => setLeaving(false), INTRO_FADE_MS);
    return () => clearTimeout(timer);
  }, [leaving]);
  if (!view.shown && !leaving) return null;
  const shown = view.shown ? view : last.current;

  return createPortal(
    <section className="intro" data-testid="intro" data-leaving={leaving || undefined} data-centre={shown.centre ?? undefined} data-side={(shown.side && shown.typing) || undefined} aria-label="Intro" onClick={onToggle}>
      {shown.centre === "loading" && (
        <div className="intro-centre" data-testid="intro-loading" role="status">
          <span className="spinner" aria-hidden="true" />
          {loading && <span>{loading.text}</span>}
          <span className="loading-bar" aria-hidden="true">
            <span style={{ width: percent(loading?.share ?? 0) }} />
          </span>
        </div>
      )}
      {shown.centre === "play" && (
        <div className="intro-centre">
          <button type="button" className="intro-play" data-testid="intro-play" aria-label="Play (Space or K)" onMouseDown={keepFocus} onClick={only(onToggle)}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 4.5v15l13-7.5z" fill="currentColor" />
            </svg>
            Play
          </button>
        </div>
      )}
      {shown.typing && (
        <p className="intro-text" data-testid="intro-text" data-text={shown.text}>
          {shown.lines.map((line, index) => (
            <span key={index} className="intro-line" data-muted={line.muted || undefined}>
              <Pieces pieces={line.said} />
              {line.caret && <span className="intro-caret" data-testid="intro-caret" aria-hidden="true" />}
              <span className="intro-rest" aria-hidden="true">
                <Pieces pieces={line.rest} />
              </span>
            </span>
          ))}
        </p>
      )}
      {shown.side && shown.typing && <div className="intro-side">{side}</div>}
      {paused && shown.typing && <PausedSign />}
      {shown.skipTo !== null && (
        <button type="button" className="intro-skip" data-testid="intro-skip" onMouseDown={keepFocus} onClick={only(onSkip)}>
          Skip intro
        </button>
      )}
    </section>,
    document.body,
  );
}

export function PausedSign() {
  return (
    <span className="intro-paused" data-testid="intro-paused" role="status">
      Paused · click to go on
    </span>
  );
}
