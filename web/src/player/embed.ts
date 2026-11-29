import { useCallback, useEffect, useRef, useState } from "react";
import type { PlayerController, PlayerStatus } from "../../../src/player/controller.js";
import { setMuted, setVolume, getSound } from "../voice/sound";
import { askToggle } from "./toggle";

const PLAY_MESSAGE = "recapp:play";
const TOGGLE_MESSAGE = "recapp:toggle";
const ENDED_MESSAGE = "recapp:ended";
const PLAYING_MESSAGE = "recapp:playing";
const SOUND_CHECK_MS = 400;

export function embedMode(search: string = typeof window === "undefined" ? "" : window.location.search): "landing" | null {
  return new URLSearchParams(search).get("embed") === "landing" ? "landing" : null;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function soundAllowed(): Promise<boolean> {
  const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Context) return true;
  let context: AudioContext;
  try {
    context = new Context();
  } catch {
    return false;
  }
  try {
    if (context.state !== "running") await Promise.race([context.resume(), wait(SOUND_CHECK_MS)]);
    return context.state === "running";
  } catch {
    return false;
  } finally {
    void context.close().catch(() => {});
  }
}

async function allowedOrigins(): Promise<string[]> {
  try {
    const response = await fetch("/api/embed", { cache: "no-store" });
    if (!response.ok) return [];
    const body = (await response.json()) as { origins?: unknown };
    return Array.isArray(body.origins) ? body.origins.filter((origin): origin is string => typeof origin === "string") : [];
  } catch {
    return [];
  }
}

function audible(): void {
  const sound = getSound();
  if (sound.volume === 0) setVolume(1);
  if (sound.muted) setMuted(false);
}

export interface EmbedStart {
  fresh: boolean;
  play(): void;
}

export function autoplayAsked(search: string = typeof window === "undefined" ? "" : window.location.search): boolean {
  return new URLSearchParams(search).get("autoplay") === "1";
}

export function plainOutroAsked(search: string = typeof window === "undefined" ? "" : window.location.search): boolean {
  return new URLSearchParams(search).get("outro") === "plain";
}

export function autoplayForced(search: string = typeof window === "undefined" ? "" : window.location.search): boolean {
  return new URLSearchParams(search).get("autoplay") === "force";
}

export function useEmbedStart(embed: boolean, player: PlayerController | null, status: PlayerStatus, autoplay = false, forced = false): EmbedStart {
  const [fresh, setFresh] = useState(embed);
  const freshRef = useRef(fresh);
  freshRef.current = fresh;
  const wanted = useRef(embed && (autoplay || forced));
  const force = useRef(embed && forced);
  const busy = useRef(false);
  const playerRef = useRef(player);
  playerRef.current = player;
  const statusRef = useRef(status);
  statusRef.current = status;

  const play = useCallback(() => {
    const current = playerRef.current;
    if (!current || statusRef.current === "loading") {
      wanted.current = true;
      return;
    }
    wanted.current = false;
    audible();
    setFresh(false);
    current.play();
  }, []);

  const tryPlay = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      if (!playerRef.current || statusRef.current === "loading") {
        wanted.current = true;
        return;
      }
      if (force.current) {
        force.current = false;
        play();
      } else if (await soundAllowed()) play();
    } finally {
      busy.current = false;
    }
  }, [play]);

  useEffect(() => {
    if (!embed) return;
    let origins: string[] | null = null;
    const pending: MessageEvent[] = [];
    const accept = (event: MessageEvent) => {
      const data = event.data as { type?: unknown } | null;
      if (!data || typeof data !== "object" || (data.type !== PLAY_MESSAGE && data.type !== TOGGLE_MESSAGE)) return;
      if (event.origin !== window.location.origin && !(origins ?? []).includes(event.origin)) return;
      if (data.type === TOGGLE_MESSAGE && !freshRef.current) askToggle();
      else void tryPlay();
    };
    const onMessage = (event: MessageEvent) => {
      if (origins === null) pending.push(event);
      else accept(event);
    };
    window.addEventListener("message", onMessage);
    void allowedOrigins().then((found) => {
      origins = found;
      for (const event of pending.splice(0)) accept(event);
    });
    return () => window.removeEventListener("message", onMessage);
  }, [embed, tryPlay]);

  useEffect(() => {
    if (!fresh) return;
    if (status === "playing") setFresh(false);
    else if (status !== "loading" && wanted.current) void tryPlay();
  }, [fresh, status, tryPlay]);

  return { fresh, play };
}

export function noticeEnded(embed: boolean): void {
  if (embed && window.parent !== window) window.parent.postMessage({ type: ENDED_MESSAGE }, "*");
}

export function useEndedNotice(embed: boolean, status: PlayerStatus, holdMs = 0): void {
  const last = useRef(status);
  useEffect(() => {
    const before = last.current;
    last.current = status;
    if (!embed || status !== "ended" || before === "ended" || window.parent === window) return;
    const notify = () => window.parent.postMessage({ type: ENDED_MESSAGE }, "*");
    if (holdMs <= 0) return notify();
    const timer = setTimeout(notify, holdMs);
    return () => clearTimeout(timer);
  }, [embed, status, holdMs]);
}

export function usePlayingNotice(embed: boolean, status: PlayerStatus): void {
  const last = useRef(status);
  useEffect(() => {
    const before = last.current;
    last.current = status;
    if (!embed || status !== "playing" || before === "playing" || window.parent === window) return;
    const viewer = typeof navigator !== "undefined" && navigator.userActivation ? navigator.userActivation.isActive : false;
    window.parent.postMessage({ type: PLAYING_MESSAGE, from: before, viewer }, "*");
  }, [embed, status]);
}
