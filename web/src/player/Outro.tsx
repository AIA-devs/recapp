import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { INTRO_FADE_MS } from "../../../src/player/intro.js";
import type { OutroView } from "../../../src/player/outro.js";
import { keepFocus } from "./focus";
import { Logo } from "../Icon";
import { only, Pieces } from "./Intro";
import { StageMic } from "../voice/MicButton";

export function OutroScreen({ view, onToggle, onClose, onReplay, asks = null }: { view: OutroView; onToggle: () => void; onClose: () => void; onReplay: () => void; asks?: ReactNode }) {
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
    <section className="intro outro" data-testid="outro" data-sign={shown.sign ? true : undefined} data-leaving={leaving || undefined} data-ended={shown.ended || undefined} data-asks={(shown.ended && asks !== null) || undefined} data-mic={shown.mic || undefined} aria-label="Outro" onClick={shown.ended ? (asks !== null ? undefined : onClose) : onToggle}>
      {shown.sign ? (
        <p className="outro-sign" data-testid="outro-text" data-text={shown.text} data-said={shown.sign.lead !== "" || undefined} data-named={shown.sign.named || undefined}>
          <span className="outro-lead">
            {shown.sign.lead}
            {shown.sign.caret && <span className="intro-caret" aria-hidden="true" />}
          </span>
          <Logo className="outro-logo" />
        </p>
      ) : (
        <p className="intro-text" data-testid="outro-text" data-text={shown.text}>
          {shown.lines.map((line, index) => (
            <span key={index} className="intro-line">
              <Pieces pieces={line.said} />
              {line.caret && <span className="intro-caret" aria-hidden="true" />}
              <span className="intro-rest" aria-hidden="true">
                <Pieces pieces={line.rest} />
              </span>
            </span>
          ))}
        </p>
      )}
      {shown.ended && (
        <button type="button" className="intro-skip" data-testid="outro-replay" onMouseDown={keepFocus} onClick={only(onReplay)}>
          Replay
        </button>
      )}
      {shown.ended && asks !== null && (
        <div className="outro-about">
          {shown.mic && <StageMic />}
          {asks}
        </div>
      )}
    </section>,
    document.body,
  );
}
