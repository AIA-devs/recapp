import { useEffect, useMemo, useRef, useState } from "react";
import type { SpokenPart } from "../../../src/ask/types.js";
import { demoDataUrl } from "../../../src/landing/static/paths.js";
import { STAGED_FILE, STAGED_LOOK_KEY, type StagedQuestion } from "../../../src/staged.js";
import type { SpokenWord } from "../../../src/voice/types.js";
import { RESUME_AFTER_MS } from "../../../src/voice/view.js";
import { useConversation } from "../ask/ConversationProvider";
import { Icon } from "../Icon";
import { STATIC_BASE } from "../static/mode";
import { useVoice } from "../voice/VoiceProvider";
import { keepFocus } from "./focus";
import { useReturnPoint, useReturnToShow } from "./ReturnToShow";
import { useShowControls } from "./ShowProvider";
import "./staged.css";

const JUMP_MS = 1500;
const AFTER_ANSWER_MS = RESUME_AFTER_MS + 300;
const YOU = "You";
const TYPE_MS = 45;
const GO_ON_MS = 700;
const FORWARD_MS = 500;

interface Cue {
  key: string;
  at: number;
  end: number;
  floor: number;
  question: StagedQuestion | null;
  chips: StagedQuestion[];
}

interface Offer {
  key: string;
  chips: StagedQuestion[];
  waitMs: number;
  askFor: StagedQuestion | null;
  since: number;
}

function clipsFrom(body: unknown): Map<string, SpokenPart> {
  const clips = new Map<string, SpokenPart>();
  const viewer = (body as { viewer?: unknown } | null)?.viewer;
  for (const line of Array.isArray(viewer) ? (viewer as Partial<SpokenPart>[]) : []) {
    if (typeof line?.text !== "string" || typeof line.file !== "string") continue;
    const words = Array.isArray(line.words) ? (line.words as SpokenWord[]) : [];
    clips.set(line.text, { file: line.file, durationMs: typeof line.durationMs === "number" ? line.durationMs : 0, text: line.text, ...(words.length > 0 ? { words } : {}) });
  }
  return clips;
}

function chipsWait(chips: readonly StagedQuestion[]): number {
  return Math.max(...chips.map((chip) => chip.wait));
}

function setLook(look: string | null): void {
  try {
    if (look === null) window.localStorage.removeItem(STAGED_LOOK_KEY);
    else window.localStorage.setItem(STAGED_LOOK_KEY, look);
  } catch {
    return;
  }
}

function changesLook(question: StagedQuestion | null): boolean {
  return question?.answer.some((step) => step.kind === "apply") ?? false;
}

export function StagedViewer() {
  const controls = useShowControls();
  const voice = useVoice();
  const conversation = useConversation();
  const back = useReturnToShow();
  const point = useReturnPoint();
  const player = controls?.player ?? null;
  const show = controls?.show ?? null;
  const engine = voice?.engine ?? null;
  const recapId = controls?.recapId ?? "";
  const [clips, setClips] = useState<Map<string, SpokenPart>>(() => new Map());
  const [offer, setOffer] = useState<Offer | null>(null);
  const [asking, setAsking] = useState<StagedQuestion | null>(null);
  const used = useRef(new Set<string>());

  const cues = useMemo<Cue[]>(() => {
    if (!show) return [];
    const found: Cue[] = [];
    show.timeline.segments.forEach((segment, index) => {
      const end = show.timeline.segments[index + 1]?.start ?? segment.end;
      const beat = show.points[segment.pointIndex]?.beats[segment.beatIndex];
      if (!beat) return;
      const floor = show.timeline.points[segment.pointIndex]?.start ?? 0;
      const key = `${segment.pointIndex}.${segment.beatIndex}`;
      if (beat.viewer) found.push({ key: `${key}.viewer`, at: Math.min(segment.end - 120, segment.start + beat.viewer.after), end, floor, question: beat.viewer, chips: [] });
      if (beat.offers && beat.offers.length > 0) found.push({ key: `${key}.chips`, at: Math.max(segment.start, segment.end - 120), end, floor, question: null, chips: beat.offers });
    });
    return found;
  }, [show]);

  useEffect(() => {
    setLook(null);
    if (STATIC_BASE === null || !recapId || cues.length === 0) return;
    let gone = false;
    fetch(demoDataUrl(STATIC_BASE, recapId, STAGED_FILE), { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((body) => {
        if (!gone) setClips(clipsFrom(body));
      })
      .catch(() => {});
    return () => {
      gone = true;
    };
  }, [recapId, cues.length]);

  const resumeEnd = useRef<number | null>(null);
  const ask = useRef<(question: StagedQuestion, who: string, end?: number) => void>(() => {});
  ask.current = (question, who, end) => {
    if (!engine) return;
    if (end !== undefined) resumeEnd.current = end;
    setOffer(null);
    used.current.add(question.text);
    setAsking(question);
    const spoken = !question.typed && who !== YOU;
    engine.staged.start(question.text, who, spoken ? (clips.get(question.text) ?? null) : null, !spoken, question.typed && !question.chip ? TYPE_MS : 0);
  };

  const fire = useRef<(cue: Cue) => void>(() => {});
  fire.current = (cue) => {
    if (!player || !engine) return;
    const phase = engine.getState().phase;
    if (phase !== "idle" && phase !== "answered") return;
    resumeEnd.current = cue.end;
    if (cue.question && !cue.question.chip) return ask.current(cue.question, cue.question.who);
    const chips = cue.question ? [cue.question] : cue.chips.filter((chip) => !used.current.has(chip.text));
    if (chips.length === 0) return;
    player.pause();
    setOffer({ key: cue.key, chips, waitMs: cue.question ? cue.question.wait : chipsWait(cue.chips), askFor: cue.question, since: performance.now() });
  };

  useEffect(() => {
    if (!player || cues.length === 0) return;
    let last = player.getState().time;
    const done = new Set<string>();
    const check = () => {
      const { time, status } = player.getState();
      const before = last;
      last = time;
      for (const cue of cues) {
        if (time < cue.floor) {
          if (done.delete(cue.key) && changesLook(cue.question)) setLook(null);
          if (cue.chips.length > 0) for (const chip of cue.chips) used.current.delete(chip.text);
          continue;
        }
        if (status !== "playing" || done.has(cue.key)) continue;
        if (before < cue.at && time >= cue.at && time - before < JUMP_MS) {
          done.add(cue.key);
          fire.current(cue);
        }
      }
    };
    return player.subscribe(check);
  }, [player, cues]);

  useEffect(() => {
    if (!player || !offer) return;
    return player.subscribe(() => {
      if (player.getState().status === "playing") setOffer(null);
    });
  }, [player, offer]);

  useEffect(() => {
    if (!offer) return;
    const timer = setTimeout(() => {
      if (offer.askFor) return ask.current(offer.askFor, offer.askFor.who);
      setOffer(null);
      conversation?.goOn();
      if (player && player.getState().status !== "playing") player.play();
    }, offer.waitMs);
    return () => clearTimeout(timer);
  }, [offer, conversation, player]);

  const questionId = voice?.state.questionId ?? null;
  const phase = voice?.state.phase ?? "idle";
  const questions = conversation?.conversation;
  const [finished, setFinished] = useState<string | null>(null);
  useEffect(() => {
    if (!questions || asking === null || questionId === null) return;
    const check = () => {
      const question = questions.getQuestions().find((candidate) => candidate.id === questionId);
      if (question && question.text.trim() === asking.text.trim() && (question.status === "done" || question.status === "failed")) setFinished(questionId);
    };
    check();
    return questions.subscribe(check);
  }, [questions, asking, questionId]);

  const chipsCue = useRef<Cue | null>(null);
  chipsCue.current = cues.find((cue) => cue.chips.length > 0 && cue.chips.some((chip) => chip.text === asking?.text)) ?? null;

  useEffect(() => {
    if (finished === null || finished !== questionId || (phase !== "idle" && phase !== "answered")) return;
    if (asking?.goOn && point && point.get() !== null) {
      const timer = setTimeout(() => {
        setFinished(null);
        setAsking(null);
        voice?.engine?.dispatch({ type: "goingOn" });
        const at = point.get();
        if (at === null || !player) return;
        point.forget();
        if (player.getState().time > at + FORWARD_MS) player.play();
        else player.playFrom(Math.max(at, resumeEnd.current ?? at));
      }, GO_ON_MS);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => {
      setFinished(null);
      setAsking(null);
      if (!player || player.getState().status === "playing") return;
      const cue = chipsCue.current;
      const left = cue ? cue.chips.filter((chip) => !used.current.has(chip.text)) : [];
      if (cue && left.length > 0) {
        setOffer({ key: cue.key, chips: left, waitMs: chipsWait(cue.chips), askFor: null, since: performance.now() });
        return;
      }
      conversation?.goOn();
      if (player.getState().status !== "playing" && back?.at == null) player.play();
    }, AFTER_ANSWER_MS);
    return () => clearTimeout(timer);
  }, [finished, questionId, phase, player, conversation, back?.at, asking, point, voice?.engine]);

  const tap = conversation?.tap;
  const panel = useRef(voice);
  panel.current = voice;
  useEffect(() => {
    if (!tap) return;
    return tap({
      events: ["staged"],
      onOpen: () => {},
      onMessage: (_event, data) => {
        let parsed: { panel?: unknown; look?: unknown } | null = null;
        try {
          parsed = JSON.parse(data) as { panel?: unknown; look?: unknown };
        } catch {
          return;
        }
        if (typeof parsed?.look === "string") setLook(parsed.look);
        if (parsed && "panel" in parsed) {
          const now = panel.current;
          if (parsed.panel === null) now?.setPanelOpen(false);
          else if (typeof parsed.panel === "string") now?.openPanel(parsed.panel);
        }
      },
    });
  }, [tap]);

  if (!offer) return null;
  const single = offer.askFor !== null;
  return (
    <div className="staged-offer" data-testid="staged-offer" data-single={single || undefined} key={offer.key + offer.since}>
      <span className="staged-offer-lead">{single ? "Ask this, or it gets asked for you" : "Your turn: ask anything with the mic, or tap a question"}</span>
      <div className="staged-offer-chips">
        {offer.chips.map((chip) => (
          <button key={chip.text} type="button" className="staged-chip" data-testid="staged-chip" onMouseDown={keepFocus} onClick={() => ask.current(chip, YOU)}>
            <Icon name="mic" />
            <span>{chip.text}</span>
          </button>
        ))}
      </div>
      <span className="staged-offer-clock" aria-hidden="true" style={{ animationDuration: `${offer.waitMs}ms` }} />
    </div>
  );
}
