import { useEffect, useMemo, useRef, useState } from "react";
import type { PlayerController, PlayerState } from "../../../src/player/controller.js";
import type { Show } from "../../../src/player/frame.js";
import { secondsLeft, shouldStop, stillHandled, waitAt, waitSpots, type WaitSpot } from "../../../src/player/wait.js";
import type { WaitExample } from "../../../src/presentation.js";
import { useConversation } from "../ask/ConversationProvider";
import { useChanges } from "../changes/ChangesProvider";
import { useVoice } from "../voice/VoiceProvider";
import { keepFocus } from "./focus";
import { useReturnPoint } from "./ReturnToShow";
import { turnHub } from "./turnHub";
import "./wait.css";

const FIELD = '[data-testid="ask-field"]';
const FOCUS_TRIES = 12;
const FOCUS_EVERY_MS = 50;
const TICK_MS = 250;
const GUIDE_RETURN_MS = 15000;

export function focusQuestionField(): void {
  let tries = 0;
  const attempt = () => {
    const field = document.querySelector<HTMLTextAreaElement>(FIELD);
    if (field && !field.disabled) {
      field.focus();
      return;
    }
    if (++tries < FOCUS_TRIES) window.setTimeout(attempt, FOCUS_EVERY_MS);
  };
  window.setTimeout(attempt, FOCUS_EVERY_MS);
}

export function useOpenQuestion(): () => void {
  const voice = useVoice();
  const conversation = useConversation();
  return () => {
    conversation?.begin();
    voice?.openPanel("ask");
    focusQuestionField();
  };
}

export function useGuideQuestion(player: PlayerController | null, onDiagram: boolean): { left: number | null; back: () => void } {
  const voice = useVoice();
  const point = useReturnPoint();
  const line = voice?.guideView.line ?? null;
  const said = line?.text ?? null;
  const last = useRef<string | null>(null);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (said === null || said === last.current) {
      if (said === null) last.current = null;
      return;
    }
    last.current = said;
    if (!onDiagram || !player || turnHub.quietGuide) return;
    if (point && point.get() === null) point.leave(player.getState().time);
    voice?.openPanel("ask");
    focusQuestionField();
    setNow(Date.now());
    setDeadline(Date.now() + GUIDE_RETURN_MS);
  }, [said, onDiagram, player, point, voice]);

  const back = () => {
    setDeadline(null);
    if (point && point.get() !== null) point.back();
    else if (player && player.getState().status === "paused") player.play();
  };
  const backRef = useRef(back);
  backRef.current = back;

  useEffect(() => {
    if (deadline === null) return;
    const timer = window.setInterval(() => {
      const at = Date.now();
      setNow(at);
      if (at >= deadline) backRef.current();
    }, TICK_MS);
    const stop = (event: Event) => {
      if (event.target instanceof Element && event.target.closest("[data-wait-go]")) return;
      setDeadline(null);
    };
    window.addEventListener("pointerdown", stop, true);
    window.addEventListener("keydown", stop, true);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("pointerdown", stop, true);
      window.removeEventListener("keydown", stop, true);
    };
  }, [deadline]);

  useEffect(() => {
    if (!player || deadline === null) return;
    return player.subscribe(() => {
      if (player.getState().status === "playing") setDeadline(null);
    });
  }, [player, deadline]);

  return { left: secondsLeft(deadline, now), back };
}

export function ShowWait({ show, player, state, away, onDiagram, lifted = false }: { show: Show; player: PlayerController; state: PlayerState; away: boolean; onDiagram: boolean; lifted?: boolean }) {
  const guided = useGuideQuestion(player, onDiagram);
  const spots = useMemo(() => waitSpots(show), [show]);
  const voice = useVoice();
  const conversation = useConversation();
  const changes = useChanges();
  const point = useReturnPoint();
  const handled = useRef<number | null>(null);
  const [active, setActive] = useState<WaitSpot | null>(null);
  const [deadline, setDeadline] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const time = state.time;
  const playing = state.status === "playing";
  const spot = waitAt(spots, time);

  handled.current = stillHandled(spots, handled.current, time);

  useEffect(() => {
    if (away || !shouldStop(spot, time, playing, handled.current) || !spot) return;
    handled.current = spot.segmentIndex;
    player.pause();
    setActive(spot);
    setNow(Date.now());
    setDeadline(Date.now() + spot.wait.ms);
    if (spot.wait.ask) {
      voice?.openPanel("ask");
      focusQuestionField();
    }
  }, [spot, time, playing, away, player, voice]);

  useEffect(() => {
    if (active && (handled.current !== active.segmentIndex || (playing && time >= active.resumeAt))) {
      setActive(null);
      setDeadline(null);
    }
  }, [active, playing, time]);

  const go = () => {
    const target = active;
    setActive(null);
    setDeadline(null);
    if (!target) return;
    point?.forget();
    player.playFrom(target.resumeAt);
  };
  const goRef = useRef(go);
  goRef.current = go;

  useEffect(() => {
    if (deadline === null) return;
    const timer = window.setInterval(() => {
      const at = Date.now();
      setNow(at);
      if (at >= deadline) goRef.current();
    }, TICK_MS);
    return () => window.clearInterval(timer);
  }, [deadline]);

  useEffect(() => {
    if (deadline === null) return;
    const stop = (event: Event) => {
      if (event.target instanceof Element && event.target.closest("[data-wait-go]")) return;
      setDeadline(null);
    };
    window.addEventListener("pointerdown", stop, true);
    window.addEventListener("keydown", stop, true);
    return () => {
      window.removeEventListener("pointerdown", stop, true);
      window.removeEventListener("keydown", stop, true);
    };
  }, [deadline]);

  const tryExample = (example: WaitExample) => {
    setDeadline(null);
    if (example.change && changes) {
      voice?.openPanel("changes");
      void changes.add(example.text);
      return;
    }
    voice?.openPanel("ask");
    void conversation?.ask(example.text);
  };

  const wait = active?.wait;
  if (!active && guided.left !== null && !away) {
    return (
      <div className="wait-card" data-testid="guide-return" data-compact data-lifted={lifted || undefined} role="group" aria-label="Back to the show">
        <p className="wait-hint">Ask about it, or go on.</p>
        <div className="wait-foot">
          <button type="button" className="wait-go" data-testid="guide-back" data-wait-go onMouseDown={keepFocus} onClick={guided.back}>
            Back to the show
          </button>
          <span className="wait-left">Going on in {guided.left} s</span>
        </div>
      </div>
    );
  }
  if (!active || !wait || away || (wait.hint === "" && wait.examples.length === 0 && wait.button === "")) return null;
  const left = secondsLeft(deadline, now);
  return (
    <div className="wait-card" data-testid="wait-card" data-compact={wait.examples.length === 0 || undefined} data-lifted={lifted || undefined} role="group" aria-label="Your turn">
      {wait.hint !== "" && <p className="wait-hint">{wait.hint}</p>}
      {wait.examples.length > 0 && (
        <div className="wait-examples">
          {wait.examples.map((example) => (
            <button key={example.text} type="button" className="wait-example" data-testid="wait-example" data-change={example.change || undefined} onMouseDown={keepFocus} onClick={() => tryExample(example)}>
              {example.text}
            </button>
          ))}
        </div>
      )}
      <div className="wait-foot">
        <button type="button" className="wait-go" data-testid="wait-go" data-wait-go onMouseDown={keepFocus} onClick={go}>
          {wait.button}
        </button>
        {left !== null && <span className="wait-left" data-testid="wait-left">Going on in {left} s</span>}
      </div>
    </div>
  );
}
