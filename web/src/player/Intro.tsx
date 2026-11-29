import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from "react";
import type { Role } from "../../../src/presentation.js";
import { createPortal } from "react-dom";
import { INTRO_FADE_MS, type IntroPiece, type IntroView, type RolePick } from "../../../src/player/intro.js";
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

function RolePicker({ pick, onRole }: { pick: RolePick; onRole: (role: Role) => void }) {
  return (
    <div className="intro-roles" data-testid="intro-roles" role="group" aria-label="Who's watching?" onClick={(event) => event.stopPropagation()}>
      <span className="intro-roles-ask">Who's watching?</span>
      <div className="intro-roles-list">
        {pick.roles.map((role) => (
          <button
            key={role.label}
            type="button"
            className="intro-role"
            data-testid="intro-role"
            data-default={role.demo === null || undefined}
            style={role.demo === null ? ({ "--pick": pick.share } as CSSProperties) : undefined}
            onMouseDown={keepFocus}
            onClick={only(() => onRole(role))}
          >
            <span>{role.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function IntroScreen({ view, loading, onToggle, onSkip, pick = null, onRole }: { view: IntroView; loading: LoadingView | null; onToggle: () => void; onSkip: () => void; pick?: RolePick | null; onRole?: (role: Role) => void }) {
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
    <section className="intro" data-testid="intro" data-leaving={leaving || undefined} data-centre={shown.centre ?? undefined} aria-label="Intro" onClick={onToggle}>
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
      {pick && onRole && view.shown && <RolePicker pick={pick} onRole={onRole} />}
      {shown.skipTo !== null && (
        <button type="button" className="intro-skip" data-testid="intro-skip" onMouseDown={keepFocus} onClick={only(onSkip)}>
          Skip intro
        </button>
      )}
    </section>,
    document.body,
  );
}
