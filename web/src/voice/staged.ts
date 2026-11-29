import type { SpokenPart } from "../../../src/ask/types.js";
import type { VoiceEvent, VoiceState } from "../../../src/voice/view.js";
import { recordingUrl } from "../api";
import { getSound, loudness, paced } from "./sound";

const TRANSCRIBE_MS = 650;
const SEND_MS = 450;

export interface StagedHost {
  recapId(): string;
  getState(): VoiceState;
  dispatch(event: VoiceEvent): void;
  setLevel(level: number): void;
  setOutsideSound(on: boolean): void;
  notify(): void;
  showPlaying(): boolean;
  stopBridge(): void;
  leave(): void;
  interrupt(): void;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export class StagedSpeech {
  private turn: { turn: number; text: string; who: string } | null = null;
  private audio: HTMLAudioElement | null = null;
  private frame = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private typing: string | null = null;
  private heard: string | null = null;

  constructor(private readonly host: StagedHost) {}

  readonly getWho = (): string | null => {
    const staged = this.turn;
    return staged && (staged.turn === this.host.getState().turn || this.typing !== null) ? staged.who : null;
  };

  readonly getTyping = (): string | null => this.typing;

  readonly getHeard = (): string | null => this.heard;

  owns(turn: number): boolean {
    return this.turn?.turn === turn;
  }

  start(text: string, who: string, clip: SpokenPart | null, typed: boolean, typeMs = 0): void {
    this.stop();
    if (typed && typeMs > 0) return this.type(text, who, typeMs);
    if (typed) {
      this.turn = { turn: this.host.getState().turn + 1, text, who };
      this.host.dispatch({ type: "typed", text });
      return;
    }
    this.host.dispatch({ type: "speechStart" });
    const turn = this.host.getState().turn;
    this.turn = { turn, text, who };
    this.host.notify();
    this.speak(turn, text, clip);
  }

  async transcript(turn: number): Promise<boolean> {
    const staged = this.turn;
    if (!staged || staged.turn !== turn) return false;
    await wait(TRANSCRIBE_MS);
    const state = this.host.getState();
    if (this.turn === staged && state.turn === turn && state.phase === "transcribing") this.host.dispatch({ type: "transcript", turn, text: staged.text });
    if (this.heard !== null) {
      this.heard = null;
      this.host.notify();
    }
    return true;
  }

  onPlay(): void {
    const state = this.host.getState();
    if (this.typing !== null) {
      this.stop();
      this.turn = null;
      return;
    }
    if (this.getWho() !== null && (state.phase === "hearing" || state.phase === "transcribing")) {
      this.stop();
      this.turn = null;
      this.host.dispatch({ type: "stagedStopped" });
    }
  }

  cancel(): void {
    const hearing = this.getWho() !== null;
    this.stop();
    this.turn = null;
    if (hearing) this.host.dispatch({ type: "stagedStopped" });
  }

  stop(keepHeard = false): void {
    if (this.typing !== null || (this.heard !== null && !keepHeard)) {
      this.typing = null;
      if (!keepHeard) this.heard = null;
      this.host.notify();
    }
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const audio = this.audio;
    this.audio = null;
    if (audio) {
      audio.pause();
      this.host.setOutsideSound(false);
    }
    this.host.setLevel(0);
  }

  private type(text: string, who: string, typeMs: number): void {
    const wasPlaying = this.host.showPlaying();
    this.host.stopBridge();
    this.host.leave();
    this.turn = { turn: this.host.getState().turn + 1, text, who };
    let shown = 0;
    const step = () => {
      shown = Math.min(text.length, shown + 1);
      this.typing = text.slice(0, shown);
      this.host.notify();
      if (shown < text.length) {
        this.timer = setTimeout(step, typeMs);
        return;
      }
      this.timer = setTimeout(() => {
        this.timer = null;
        this.typing = null;
        this.host.dispatch({ type: "typed", text });
        if (wasPlaying) this.host.interrupt();
      }, SEND_MS);
    };
    this.timer = setTimeout(step, typeMs);
  }

  private speak(turn: number, text: string, clip: SpokenPart | null): void {
    const audio = clip ? paced(new Audio(recordingUrl(this.host.recapId(), clip.file))) : null;
    const finish = () => {
      if (audio !== null && this.audio !== audio && this.timer === null) return;
      this.heard = text;
      this.stop(true);
      const state = this.host.getState();
      if (state.turn === turn && state.phase === "hearing") this.host.dispatch({ type: "speechEnd" });
    };
    const words = clip?.words ?? [];
    const lengthMs = clip?.durationMs || Math.max(1200, text.length * 60);
    const began = performance.now();
    const elapsed = () => (audio && this.audio === audio ? audio.currentTime * 1000 : performance.now() - began);
    const tick = () => {
      const at = elapsed();
      const inWord = words.length === 0 ? at < lengthMs : words.some((word) => at >= word.startMs - 30 && at <= word.endMs + 30);
      const said = words.length === 0 ? text : words.filter((word) => word.startMs <= at).map((word) => word.text).join(" ");
      if (said !== "" && said !== this.heard) {
        this.heard = said;
        this.host.notify();
      }
      const wobble = 0.5 + 0.5 * Math.abs(Math.sin(at / 47) * Math.cos(at / 113));
      this.host.setLevel(inWord ? 0.03 + 0.09 * wobble : 0.004);
      this.frame = requestAnimationFrame(tick);
    };
    this.frame = requestAnimationFrame(tick);
    if (!audio) {
      this.timer = setTimeout(finish, lengthMs);
      return;
    }
    const silent = () => {
      if (this.audio !== audio) return;
      this.audio = null;
      this.host.setOutsideSound(false);
      this.timer = setTimeout(finish, lengthMs);
    };
    audio.volume = loudness(getSound());
    this.audio = audio;
    this.host.setOutsideSound(true);
    audio.addEventListener("ended", finish);
    audio.addEventListener("error", silent);
    void audio.play().catch(silent);
  }
}
