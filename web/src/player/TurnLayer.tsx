import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import type { Box, Hands, TurnExpect } from "../../../src/presentation.js";
import { VIEWPORT } from "../../../src/presentation.js";
import { questionMatches } from "../../../src/turns.js";
import { EXPECT_LABELS, forgottenTurns, placeMatches, resumeAfterTurn, turnStillOpen, turnWindows, waitLeft, type TurnWindow } from "../../../src/player/turns.js";
import { useConversation } from "../ask/ConversationProvider";
import { useChangesState } from "../changes/ChangesProvider";
import { useLive, useLiveEngine } from "../live/LiveProvider";
import { useVoice } from "../voice/VoiceProvider";
import { keepFocus } from "./focus";
import { PromptCard, PromptHint } from "./PromptCard";
import { useReturnPoint } from "./ReturnToShow";
import { useMoment, useShowControls } from "./ShowProvider";
import { turnBusy, turnHub } from "./turnHub";
import "./turns.css";

const NO_HANDS: Hands = {};
const TOUCH_PAUSE_MS = 800;
const TOUCH_RESUME_MS = 700;
const AUTO_LEAD_MS = 250;
const AUTO_CHAR_MS = 45;
const AUTO_SEND_MS = 450;
const OFFLINE_HOLD_MS = 3500;
const REACT_MIN_MS = 6000;
const REACT_CHARACTER_MS = 110;
const RELEASE_MS = 400;

function noSubscription(): () => void {
  return () => {};
}

function percent(value: number): string {
  return `${(value * 100).toFixed(3)}%`;
}

export interface TurnRing {
  box: Box | null;
  mark: string | null;
}

class RingStore {
  private ring: TurnRing | null = null;
  private readonly listeners = new Set<() => void>();
  readonly get = (): TurnRing | null => this.ring;
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  set(ring: TurnRing | null): void {
    if (ring?.box === this.ring?.box && ring?.mark === this.ring?.mark) return;
    this.ring = ring;
    for (const listener of [...this.listeners]) listener();
  }
}

export const turnRing = new RingStore();

function marked(mark: string): Box[] {
  const frame = document.querySelector<HTMLIFrameElement>('[data-testid="live-embed"]');
  try {
    const page = frame?.contentDocument;
    if (!page) return [];
    return mark.split(",").flatMap((part) => {
      const rect = page.querySelector(part.trim())?.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0 || rect.bottom <= 0 || rect.top >= VIEWPORT.height) return [];
      return [{ x: rect.left, y: rect.top, width: rect.width, height: rect.height }];
    });
  } catch {
    return [];
  }
}

function sameBoxes(a: readonly Box[], b: readonly Box[]): boolean {
  return a.length === b.length && a.every((box, index) => box.x === b[index]?.x && box.y === b[index]?.y && box.width === b[index]?.width && box.height === b[index]?.height);
}

export function TurnRingView() {
  const ring = useSyncExternalStore(turnRing.subscribe, turnRing.get);
  const [found, setFound] = useState<Box[]>([]);
  const mark = ring?.mark ?? null;
  useEffect(() => {
    setFound([]);
    if (!mark) return;
    const look = () => setFound((before) => {
      const now = marked(mark);
      return sameBoxes(now, before) ? before : now;
    });
    let frame = 0;
    const loop = () => {
      look();
      frame = requestAnimationFrame(loop);
    };
    loop();
    return () => cancelAnimationFrame(frame);
  }, [mark]);
  const boxes = mark ? found : ring?.box ? [ring.box] : [];
  const pad = 6;
  return (
    <>
      {boxes.map((box, index) => (
        <div
          key={index}
          className="turn-ring"
          data-testid="turn-ring"
          aria-hidden="true"
          style={{
            left: percent((box.x - pad) / VIEWPORT.width),
            top: percent((box.y - pad) / VIEWPORT.height),
            width: percent((box.width + 2 * pad) / VIEWPORT.width),
            height: percent((box.height + 2 * pad) / VIEWPORT.height),
          }}
        />
      ))}
    </>
  );
}

export function opensInside(data: unknown): boolean {
  const nodes = (data as { nodes?: unknown } | null)?.nodes;
  return Array.isArray(nodes) && nodes.some((node) => typeof node === "object" && node !== null && "inside" in node);
}

export function TurnLayer({ hands, onPage }: { hands: Hands | null | undefined; onPage: boolean }) {
  const controls = useShowControls();
  const moment = useMoment();
  const engine = useLiveEngine();
  const live = useLive();
  const liveRef = useRef(live);
  liveRef.current = live;
  const point = useReturnPoint();
  const voice = useVoice();
  const conversation = useConversation();
  const changes = useChangesState();
  const show = controls?.show ?? null;
  const settings = hands ?? NO_HANDS;
  const windows = useMemo(() => (show ? turnWindows(show.timeline, show.points) : []), [show]);
  const [done, setDone] = useState<ReadonlySet<string>>(() => new Set());
  const doneRef = useRef(done);
  const [reacting, setReacting] = useState<string | null>(null);
  const [tried, setTried] = useState<ReadonlySet<TurnExpect>>(() => new Set());
  const triedRef = useRef(tried);
  const [draft, setDraft] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const time = moment?.state.time ?? 0;
  const pointIndex = moment?.frame.pointIndex ?? 0;
  const active = turnStillOpen(windows, time);
  const open = active && !done.has(active.key) ? active : null;
  const late = open !== null && time >= open.end;
  const [said, setSaid] = useState<{ key: string; text: string; change: boolean } | null>(null);
  const openRef = useRef(open);
  openRef.current = open;
  const pointRef = useRef(pointIndex);
  pointRef.current = pointIndex;
  const voiceRef = useRef(voice);
  voiceRef.current = voice;
  const guide = voice?.guide ?? null;
  const guideRef = useRef(guide);
  guideRef.current = guide;

  const markDone = (key: string, on: boolean) => {
    const next = new Set(doneRef.current);
    if (on) next.add(key);
    else next.delete(key);
    doneRef.current = next;
    setDone(next);
  };

  const tick = (expect: TurnExpect) => {
    if (triedRef.current.has(expect)) return;
    const next = new Set(triedRef.current).add(expect);
    triedRef.current = next;
    setTried(next);
    const line = expect === "page" || expect === "open" ? settings.tried?.[expect] : undefined;
    const busy = (openRef.current !== null && openRef.current.turn.free !== true) || reactingRef.current !== null;
    if (line && !busy && settings.checklist?.includes(expect)) guideRef.current?.sayLine(line, () => {});
  };
  const tickRef = useRef(tick);
  tickRef.current = tick;
  const reactingRef = useRef(reacting);
  reactingRef.current = reacting;

  const act = (window: TurnWindow, spoken: boolean, answer: string | null = null) => {
    if (doneRef.current.has(window.key) || !controls) return;
    if (window.turn.free) {
      if (answer !== null && !spoken)
        guideRef.current?.sayLine(answer, () => {
          point?.forget();
          controls.player.play();
        });
      return;
    }
    markDone(window.key, true);
    tickRef.current(window.turn.expect);
    if (spoken) return;
    const player = controls.player;
    if (player.getState().status === "playing") player.pause();
    setReacting(window.key);
    let prepared = false;
    const prepare = () => {
      if (prepared || window.turn.expect !== "page") return;
      prepared = true;
      if (point && point.get() !== null) point.seek(window.resume);
      liveRef.current?.showSnapshots();
    };
    const timer = window.turn.expect === "page" ? setTimeout(prepare, 2500) : null;
    const line = answer ?? window.turn.reacts;
    let gone = false;
    const forget = () => setReacting((current) => (current === window.key ? null : current));
    const goOn = () => {
      if (gone) return;
      gone = true;
      clearTimeout(limit);
      if (timer) clearTimeout(timer);
      prepare();
      forget();
      point?.forget();
      player.playFrom(window.resume);
    };
    const limit = setTimeout(() => {
      if (gone) return;
      const now = player.getState();
      if (now.status === "paused" && now.answering === undefined) return goOn();
      gone = true;
      if (timer) clearTimeout(timer);
      forget();
    }, Math.max(REACT_MIN_MS, line.length * REACT_CHARACTER_MS));
    if (guideRef.current) guideRef.current.sayLine(line, goOn);
    else goOn();
  };
  const actRef = useRef(act);
  actRef.current = act;

  useEffect(() => {
    turnHub.resumeAt = (at) => resumeAfterTurn(windows, doneRef.current, at);
    return () => {
      turnHub.resumeAt = null;
    };
  }, [windows]);

  useEffect(() => {
    const forgotten = forgottenTurns(windows, doneRef.current, time);
    if (forgotten.length === 0) return;
    const next = new Set(doneRef.current);
    for (const key of forgotten) next.delete(key);
    doneRef.current = next;
    setDone(next);
  }, [windows, time]);

  const armedKey = open && (open.turn.expect === "ask" || open.turn.expect === "change" || open.turn.free) ? open.key : null;
  useEffect(() => {
    const window = armedKey ? windows.find((candidate) => candidate.key === armedKey) : null;
    turnHub.armed = window ? { key: window.key, answer: window.turn.reacts, change: window.turn.expect === "change", question: window.turn.question ?? null, ...(window.turn.match ? { match: window.turn.match } : {}) } : null;
    return () => {
      turnHub.armed = null;
    };
  }, [armedKey, windows]);

  useEffect(() => {
    if (reacting === null || !controls) return;
    const player = controls.player;
    const check = () => {
      const now = player.getState();
      if (now.status === "playing" || now.answering !== undefined) setReacting(null);
    };
    return player.subscribe(check);
  }, [reacting, controls]);

  useEffect(() => {
    turnHub.quietGuide = open !== null || reacting !== null;
    turnBusy.set(open !== null || reacting !== null);
  }, [open, reacting]);
  useEffect(() => () => turnBusy.set(false), []);

  const followed = useRef(new Set<string>());
  const offline = settings.offline ?? null;
  useEffect(() => {
    if (!conversation || !controls || offline === null) return;
    const questions = conversation.conversation;
    const seen = new Set(questions.getQuestions().filter((question) => question.status === "done" || question.status === "failed").map((question) => question.id));
    let timer: ReturnType<typeof setTimeout> | null = null;
    const goOn = () => {
      timer = setTimeout(() => {
        timer = null;
        if (controls.player.getState().status !== "paused") return;
        point?.forget();
        controls.player.play();
      }, OFFLINE_HOLD_MS);
    };
    const check = () => {
      for (const question of questions.getQuestions()) {
        if (seen.has(question.id) || (question.status !== "done" && question.status !== "failed")) continue;
        seen.add(question.id);
        if (question.answer !== offline || question.speech !== undefined || followed.current.has(question.id)) continue;
        if (guideRef.current) guideRef.current.sayLine(offline, goOn);
        else goOn();
      }
    };
    const stop = questions.subscribe(check);
    return () => {
      stop();
      if (timer) clearTimeout(timer);
    };
  }, [conversation, controls, offline, point]);

  useEffect(() => {
    setDraft("");
    setProblem(null);
  }, [open?.key]);

  const fallback = open && show ? show.timeline.segments.findIndex((segment) => segment.pointIndex === open.pointIndex && segment.beatIndex === open.beatIndex + 1) : -1;
  const ringBox = open && !late && !open.turn.quiet && open.turn.expect === "page" && fallback >= 0 && show ? (show.targets[fallback] ?? null) : null;
  const turnMark = open && !late && !open.turn.quiet && open.turn.expect !== "open" ? (open.turn.mark ?? null) : null;
  const reacted = reacting !== null ? windows.find((window) => window.key === reacting) : undefined;
  const reactMark = reacted && (reacted.turn.expect === "ask" || reacted.turn.expect === "change") ? (reacted.turn.mark ?? null) : null;
  const beatMark = show && moment ? (show.points[moment.frame.pointIndex]?.beats[moment.frame.beatIndex]?.mark ?? null) : null;
  const ringMark = reactMark ?? turnMark ?? beatMark;
  useEffect(() => {
    turnRing.set(ringBox || ringMark ? { box: ringBox, mark: ringMark } : null);
  }, [ringBox, ringMark]);
  useEffect(() => () => turnRing.set(null), []);

  useEffect(() => {
    if (!engine) return;
    const check = () => {
      const state = engine.embed.getState();
      if (!state.control) return;
      tickRef.current("page");
      const window = openRef.current;
      if (window?.turn.expect === "page" && !window.turn.free && placeMatches(window.turn, state.place)) actRef.current(window, false);
    };
    check();
    return engine.embed.subscribe(check);
  }, [engine]);

  useEffect(() => {
    const place = controls?.place;
    if (!place) return;
    return place.subscribe(() => {
      const at = place.at(pointRef.current);
      if (!at || !at.byViewer || at.openPath.length === 0) return;
      tickRef.current("open");
      const window = openRef.current;
      if (window?.turn.expect !== "open") return;
      if (!window.turn.node || at.openPath.some((node) => node.id === window.turn.node)) actRef.current(window, false);
    });
  }, [controls?.place]);

  useEffect(() => {
    const stopAsked = turnHub.onAsked((asked) => {
      const window = windows.find((candidate) => candidate.key === asked.key);
      if (!window) return;
      if (asked.change) tickRef.current("change");
      if (!window.turn.free) setSaid({ key: window.key, text: asked.text, change: asked.change });
      if (asked.change) voiceRef.current?.openPanel("changes");
      actRef.current(window, asked.spoken, asked.answer);
    });
    const stopTried = turnHub.onTried((expect) => tickRef.current(expect));
    return () => {
      stopAsked();
      stopTried();
    };
  }, [windows]);

  const sendRef = useRef<(text: string, change?: boolean) => Promise<void>>(async () => {});
  const diagramTouch = useRef(0);
  useEffect(() => {
    const onDown = (event: PointerEvent) => {
      if (event.target instanceof Element && event.target.closest('[data-testid="visual"]')) diagramTouch.current = performance.now();
    };
    document.addEventListener("pointerdown", onDown, true);
    return () => document.removeEventListener("pointerdown", onDown, true);
  }, []);

  useEffect(() => {
    if (!controls) return;
    const player = controls.player;
    let status = player.getState().status;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const stop = player.subscribe(() => {
      const now = player.getState().status;
      if (now === status) return;
      status = now;
      const window = openRef.current;
      if (now !== "paused" || !window || window.turn.free || performance.now() - diagramTouch.current > TOUCH_PAUSE_MS) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        if (player.getState().status !== "paused" || reactingRef.current !== null || doneRef.current.has(window.key) || openRef.current?.key !== window.key) return;
        point?.forget();
        player.play();
      }, TOUCH_RESUME_MS);
    });
    return () => {
      stop();
      if (timer) clearTimeout(timer);
    };
  }, [controls, point]);

  const autoRef = useRef<string | null>(null);
  const [typingFor, setTypingFor] = useState<string | null>(null);
  const startAuto = (window: TurnWindow) => {
    const text = window.turn.question;
    if (!controls || !text || autoRef.current === window.key || doneRef.current.has(window.key)) return;
    autoRef.current = window.key;
    controls.player.pause();
    setTypingFor(window.key);
    let typed = 0;
    const timer = setInterval(() => {
      typed++;
      setDraft(text.slice(0, typed));
      if (typed < text.length) return;
      clearInterval(timer);
      setTimeout(() => {
        setTypingFor(null);
        void sendRef.current(text);
      }, AUTO_SEND_MS);
    }, AUTO_CHAR_MS);
  };
  const startAutoRef = useRef(startAuto);
  startAutoRef.current = startAuto;
  const playing = moment?.state.status === "playing";
  useEffect(() => {
    if (!open || !open.turn.auto || !playing || reacting !== null || done.has(open.key) || autoRef.current === open.key) return;
    if (time >= open.end - AUTO_LEAD_MS) startAutoRef.current(open);
  }, [open, playing, reacting, done, time]);
  useEffect(() => {
    if (autoRef.current !== null && !done.has(autoRef.current) && !windows.some((window) => window.key === autoRef.current && time >= window.start)) autoRef.current = null;
  }, [done, time, windows]);

  const changeCount = changes.changes.length;
  const seenChanges = useRef(changeCount);
  useEffect(() => {
    if (changeCount > seenChanges.current) tickRef.current("change");
    seenChanges.current = changeCount;
  }, [changeCount]);

  const holding = useRef(false);
  const release = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    holding.current = false;
    return () => {
      if (release.current) clearTimeout(release.current);
      release.current = null;
    };
  }, [open?.key]);

  if (!controls || !show) return null;

  const send = async (text: string, change = false) => {
    if (!conversation || text.trim() === "") return;
    setProblem(null);
    const armed = turnHub.armed;
    if (change && armed) turnHub.armed = { ...armed, change: true, answer: settings.tried?.change ?? armed.answer, question: text };
    const canned = turnHub.armed !== null && (turnHub.armed.change || questionMatches(text, turnHub.armed.match));
    const asking = conversation.ask(text);
    turnHub.armed = armed;
    const outcome = await asking;
    if (!outcome.ok) return setProblem(outcome.error);
    setDraft("");
    if (!canned) followAnswer(outcome.id, free);
  };
  const followAnswer = (id: string, staying: boolean) => {
    if (!conversation) return;
    followed.current.add(id);
    const questions = conversation.conversation;
    let stop: (() => void) | null = null;
    let said = false;
    const check = () => {
      const question = questions.getQuestions().find((candidate) => candidate.id === id);
      if (said || !question || (question.status !== "done" && question.status !== "failed")) return;
      said = true;
      stop?.();
      const text = question.status === "done" ? question.answer : (question.error ?? "");
      guideRef.current?.sayLine(text, () => {
        if (staying) {
          point?.forget();
          controls.player.play();
        } else point?.back();
      });
    };
    stop = questions.subscribe(check);
    check();
  };
  sendRef.current = send;
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    void send(draft);
  };
  const doItForMe = () => {
    if (!open) return;
    if (open.turn.auto) return startAuto(open);
    conversation?.cancel();
    point?.forget();
    controls.player.playFrom(open.end);
  };

  const onHold = (held: boolean) => {
    if (release.current) clearTimeout(release.current);
    release.current = null;
    if (held) {
      holding.current = true;
      conversation?.begin();
      return;
    }
    if (!holding.current) return;
    holding.current = false;
    release.current = setTimeout(() => {
      release.current = null;
      const now = controls.player.getState();
      if (now.status !== "paused" || now.answering !== undefined || reactingRef.current !== null || openRef.current === null) return;
      conversation?.cancel();
      point?.forget();
      controls.player.play();
    }, RELEASE_MS);
  };

  const free = open?.turn.free === true;
  const prompted = open !== null && !free && (open.turn.expect === "change" || open.turn.expect === "ask");
  const hinted = open !== null && !free && !prompted;
  const talking = open && (open.turn.expect === "ask" || open.turn.expect === "change" || free);
  const left = open ? waitLeft(open, time) : 0;
  const checklist = settings.checklist ?? [];

  return (
    <>
      {open && prompted && !open.turn.quiet && !late && (
        <div className="turn-prompt" data-testid="turn-card" data-expect={open.turn.expect} data-waiting={time >= open.waitFrom || undefined} role="dialog" aria-label={open.turn.expect === "ask" ? "Ask a question" : "Make a change"}>
          <PromptCard
            key={open.key}
            testId="turn"
            label={open.turn.expect === "ask" ? "Your question" : "What you would change"}
            placeholder={open.turn.expect === "ask" ? "Ask a question…" : "Make a change…"}
            value={draft}
            problem={problem}
            next={{ label: "Continue demo", onPress: doItForMe }}
            onChange={setDraft}
            onSend={() => void send(draft)}
            onHold={onHold}
          />
        </div>
      )}
      {open && hinted && !open.turn.quiet && !late && (
        <div className="turn-prompt" data-testid="turn-card" data-expect={open.turn.expect} data-waiting={time >= open.waitFrom || undefined} role="dialog" aria-label="Your turn">
          <PromptHint key={open.key} testId="turn" hint={open.turn.hint} next={{ label: "Continue demo", onPress: doItForMe }} />
        </div>
      )}
      {open && !prompted && !hinted && !open.turn.quiet && !late && (
        <div className="turn-card" data-testid="turn-card" data-expect={open.turn.expect} data-waiting={time >= open.waitFrom || undefined} role="dialog" aria-label="Your turn">
          <div className="turn-head">
            <span className="turn-dot" aria-hidden="true" />
            <span className="turn-label">{typingFor === open.key ? "I'll try one for you" : "Your turn"}</span>
          </div>
          <p className="turn-hint" data-testid="turn-hint">
            {open.turn.hint}
          </p>
          {talking && (
            <form className="turn-ask" onSubmit={onSubmit}>
              <input
                className="turn-input"
                data-testid="turn-input"
                value={draft}
                placeholder={free ? "Ask anything" : open.turn.expect === "ask" ? "Type your question" : "Type what you would change"}
                aria-label={open.turn.expect === "ask" ? "Your question" : "What you would change"}
                onFocus={() => conversation?.begin()}
                onChange={(event) => setDraft(event.target.value)}
              />
              <button type="submit" className="turn-send" data-testid="turn-send" disabled={draft.trim() === ""}>
                Send
              </button>
            </form>
          )}
          {free && open.turn.mark && <span className="turn-try">Click any ticket in the app</span>}
          {talking && open.turn.question && (
            <button type="button" className="turn-chip" data-testid="turn-chip" onMouseDown={keepFocus} onClick={() => void send(open.turn.question ?? "")}>
              {open.turn.expect === "change" && !free ? `Try: “${open.turn.question}”` : `Ask: “${open.turn.question}”`}
            </button>
          )}
          {free && open.turn.change && (
            <button type="button" className="turn-chip" data-testid="turn-chip-change" onMouseDown={keepFocus} onClick={() => void send(open.turn.change ?? "", true)}>
              {`Change: “${open.turn.change}”`}
            </button>
          )}
          {talking && <span className="turn-or">or press the microphone below and say it</span>}
          {problem && (
            <span className="turn-problem" role="alert">
              {problem}
            </span>
          )}
          {!late && (
            <div className="turn-foot">
              <span className="turn-bar" aria-hidden="true">
                <span className="turn-bar-left" style={{ transform: `scaleX(${left.toFixed(3)})` }} />
              </span>
              <button type="button" className="turn-skip" data-testid="turn-skip" onMouseDown={keepFocus} onClick={doItForMe}>
                {free ? "I'm done" : "Show me instead"}
              </button>
            </div>
          )}
        </div>
      )}
      {reacting !== null && !open && !windows.find((window) => window.key === reacting)?.turn.quiet && (
        <div className="turn-card" data-testid="turn-done" data-state="done" role="status">
          <div className="turn-head">
            <span className="turn-check" aria-hidden="true">
              ✓
            </span>
            <span className="turn-label">{said?.key === reacting ? (said.change ? "Noted as a change" : "You asked") : "You did it"}</span>
          </div>
          {said?.key === reacting && (
            <p className="turn-said" data-testid="turn-said">
              “{said.text}”
            </p>
          )}
        </div>
      )}
      {checklist.length > 0 && (
        <div className="turn-list" data-testid="turn-list" aria-label="Things to try">
          <span className="turn-list-title">Try it yourself</span>
          {checklist.map((expect) => {
            const box = (
              <span className="turn-list-box" aria-hidden="true">
                {tried.has(expect) ? "✓" : ""}
              </span>
            );
            if ((expect === "ask" || expect === "change") && voice) {
              return (
                <button type="button" key={expect} className="turn-list-item" data-done={tried.has(expect) || undefined} data-testid={`try-${expect}`} onMouseDown={keepFocus} onClick={() => voice.openPanel("ask")}>
                  {box}
                  {EXPECT_LABELS[expect]}
                </button>
              );
            }
            return (
              <span key={expect} className="turn-list-item" data-done={tried.has(expect) || undefined} data-testid={`try-${expect}`}>
                {box}
                {EXPECT_LABELS[expect]}
              </span>
            );
          })}
        </div>
      )}
    </>
  );
}
