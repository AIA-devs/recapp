import type { ChatPhase, ChatScene } from "../presentation.js";
import type { Show } from "./frame.js";
import { introOf } from "./intro.js";

export const CHAT_LEAVE_MS = 700;
const TYPE_MS_PER_CHAR = 30;
const TYPE_MAX_SHARE = 0.5;
const SEND_PAUSE_MS = 250;
const ANSWER_LAND_MS = 350;
const COMMAND_WAIT_MS = 350;
const COMMAND_MS_PER_CHAR = 120;
const MENU_HOLD_MS = 450;
const LINK_SHOWN_MS = 600;
const POINTER_MOVE_MS = 900;
const PRESS_MS = 350;

export interface ChatPart {
  phase: ChatPhase;
  start: number;
  end: number;
}

export interface ChatIntro {
  scene: ChatScene;
  start: number;
  end: number;
  next: number | null;
  parts: ChatPart[];
  seconds: number;
}

export interface ChatView {
  shown: boolean;
  draft: string;
  requestSent: boolean;
  tools: number;
  clock: string | null;
  worked: boolean;
  answer: boolean;
  scroll: number;
  menu: boolean;
  commandSent: boolean;
  preparing: number | null;
  link: boolean;
  pointer: number | null;
  pressed: boolean;
  invite: boolean;
  runAt: number | null;
  leave: number;
  skipTo: number | null;
}

export const NO_CHAT: ChatView = {
  shown: false,
  draft: "",
  requestSent: false,
  tools: 0,
  clock: null,
  worked: false,
  answer: false,
  scroll: 0,
  menu: false,
  commandSent: false,
  preparing: null,
  link: false,
  pointer: null,
  pressed: false,
  invite: false,
  runAt: null,
  leave: 0,
  skipTo: null,
};

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

export function workedSeconds(worked: string): number {
  const unit = (pattern: RegExp) => Number(pattern.exec(worked)?.[1] ?? 0);
  return unit(/(\d+)\s*h/) * 3600 + unit(/(\d+)\s*m(?!s)/) * 60 + unit(/(\d+)\s*s/);
}

export function clockText(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const rest = whole % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${rest}s`;
  return `${rest}s`;
}

export function chatIntroOf(show: Show): ChatIntro | null {
  const intro = introOf(show);
  const point = show.points[0];
  if (!intro || !point?.chat) return null;
  const parts: ChatPart[] = [];
  let phase: ChatPhase = "ask";
  show.timeline.segments.forEach((segment) => {
    if (segment.pointIndex !== 0) return;
    phase = point.beats[segment.beatIndex]?.chat ?? phase;
    const last = parts[parts.length - 1];
    if (last && last.phase === phase) last.end = segment.end;
    else parts.push({ phase, start: segment.start, end: segment.end });
  });
  const final = parts[parts.length - 1];
  if (final) final.end = intro.end;
  return { scene: point.chat, start: intro.start, end: intro.end, next: intro.next, parts, seconds: workedSeconds(point.chat.worked) };
}

function easeIn(share: number): number {
  return share * share;
}

function partOf(intro: ChatIntro, phase: ChatPhase): ChatPart | null {
  return intro.parts.find((part) => part.phase === phase) ?? null;
}

export function chatAt(intro: ChatIntro | null, time: number): ChatView {
  if (!intro || time < intro.start || time >= intro.end + CHAT_LEAVE_MS) return NO_CHAT;
  const { scene } = intro;
  const view: ChatView = { ...NO_CHAT, shown: true, leave: clamp01((time - intro.end) / CHAT_LEAVE_MS), skipTo: time < intro.end ? intro.next : null };

  const ask = partOf(intro, "ask");
  if (ask && time >= ask.start) {
    const length = ask.end - ask.start;
    const since = time - ask.start;
    const typing = Math.min(length * TYPE_MAX_SHARE, scene.request.length * TYPE_MS_PER_CHAR);
    const sentAt = typing + SEND_PAUSE_MS;
    if (since < sentAt) view.draft = scene.request.slice(0, Math.ceil(scene.request.length * clamp01(since / typing)));
    else {
      view.requestSent = true;
      const share = clamp01((since - sentAt) / Math.max(1, length - sentAt));
      view.tools = Math.min(scene.work.length, Math.floor(scene.work.length * share) + 1);
      view.clock = clockText(intro.seconds * share);
    }
  }

  const answer = partOf(intro, "answer");
  if (answer && time >= answer.start) {
    view.requestSent = true;
    view.tools = scene.work.length;
    view.clock = null;
    view.worked = true;
    view.answer = true;
    const length = answer.end - answer.start;
    view.scroll = easeIn(clamp01((time - answer.start - ANSWER_LAND_MS) / Math.max(1, length - ANSWER_LAND_MS)));
  }

  const invite = partOf(intro, "invite");
  const recapp = partOf(intro, "recapp");
  if (invite && time >= invite.start && (!recapp || time < recapp.start)) {
    view.invite = true;
    view.runAt = recapp ? recapp.start : null;
  }

  if (recapp && time >= recapp.start) {
    view.scroll = view.answer ? 1 : 0;
    const since = time - recapp.start;
    const typing = scene.command.length * COMMAND_MS_PER_CHAR;
    const sentAt = COMMAND_WAIT_MS + typing + MENU_HOLD_MS;
    if (since < sentAt) {
      view.draft = scene.command.slice(0, Math.ceil(scene.command.length * clamp01((since - COMMAND_WAIT_MS) / typing)));
      view.menu = view.draft.startsWith("/");
    } else {
      view.draft = "";
      view.commandSent = true;
      const until = intro.end - CHAT_LEAVE_MS / 2;
      const from = recapp.start + sentAt;
      if (scene.link) {
        const pressAt = until - PRESS_MS;
        const moveAt = pressAt - POINTER_MOVE_MS;
        const linkAt = Math.max(from, moveAt - LINK_SHOWN_MS);
        view.link = time >= linkAt;
        view.preparing = view.link ? null : clamp01((time - from) / Math.max(1, linkAt - from));
        view.pointer = view.link && time >= moveAt ? clamp01((time - moveAt) / POINTER_MOVE_MS) : null;
        view.pressed = view.link && time >= pressAt;
      } else {
        view.preparing = clamp01((time - from) / Math.max(1, until - from));
      }
    }
  }
  return view;
}
