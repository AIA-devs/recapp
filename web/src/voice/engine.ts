import type { Moment, Question, SpokenPart } from "../../../src/ask/types.js";
import { AnswerStops } from "../../../src/voice/answerStops.js";
import { SpeechQueue } from "../../../src/voice/keys.js";
import type { SpokenWord } from "../../../src/voice/types.js";
import type { ListenerEvent } from "../../../src/voice/listener.js";
import { HINT_MS, hintFor, initialVoice, NOTED_MS, voiceStep, type ActivityKind, type ServiceState, type VoiceEffect, type VoiceEvent, type VoiceState } from "../../../src/voice/view.js";
import { aboutOf, answerWaits, NO_THINKING, THINKING_LINES, thinkingStep, type ThinkingEffect, type ThinkingEvent, type ThinkingState } from "../../../src/voice/thinking.js";
import { uploadWav } from "../../../src/voice/wav.js";
import { PART_ENDED } from "../../../src/staged.js";
import { recordingUrl, transcribeUrl, voiceUrl } from "../api";
import { MicError, Microphone } from "./capture";
import { getSound, loudness } from "./sound";

const NO_WORDS: readonly SpokenWord[] = [];
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const SOUND_TAIL_MS = 350;
const UNBLOCK_WAIT_MS = 400;
const STAGED_TRANSCRIBE_MS = 650;
const STAGED_SEND_MS = 450;
const UNREACHABLE = "RECAPP could not be reached. Check that it is still running, then speak again.";

export interface VoiceDeps {
  recapId: string;
  narrated: boolean;
  mark(): Moment | null;
  leave(at: Moment | null): Moment | null;
  ask(text: string, at: Moment | null): Promise<{ ok: true; id: string } | { ok: false; error: string }>;
  find(id: string): Question | null;
  showPlaying(): boolean;
  back(exact: boolean): void;
  stopBridge(): void;
  goOn(): void;
  acted(question: Question): boolean;
  dropAnswer(id: string): void;
}

export interface VoicePreferences {
  muted: boolean;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function linesFrom(body: unknown): SpokenPart[] {
  const lines = (body as { lines?: unknown } | null)?.lines;
  if (!Array.isArray(lines)) return [];
  return lines.flatMap((line: { file?: unknown; durationMs?: unknown; text?: unknown; words?: unknown }) => {
    if (typeof line?.file !== "string" || typeof line.text !== "string") return [];
    const words = Array.isArray(line.words) ? line.words.filter((word): word is SpokenWord => typeof word?.text === "string" && typeof word.startMs === "number" && typeof word.endMs === "number") : [];
    return [{ file: line.file, durationMs: typeof line.durationMs === "number" ? line.durationMs : 0, text: line.text, ...(words.length > 0 ? { words } : {}) }];
  });
}

function errorIn(body: unknown): string | null {
  const error = (body as { error?: unknown } | null)?.error;
  return typeof error === "string" && error.trim() !== "" ? error : null;
}

export class VoiceEngine {
  private state: VoiceState;
  private readonly listeners = new Set<() => void>();
  private readonly levelListeners = new Set<(level: number) => void>();
  private readonly queue = new SpeechQueue<SpokenPart>();
  private readonly moments = new Map<number, Moment | null>();
  private readonly recordings = new Map<number, { samples: Float32Array; sampleRate: number }>();
  private mic: Microphone | null = null;
  private opening = false;
  private audio: HTMLAudioElement | null = null;
  private current: string | null = null;
  private pending: Moment | null = null;
  private resumeTimer: ReturnType<typeof setTimeout> | null = null;
  private raisedUntil = 0;
  private wasPlaying = false;
  private destroyed = false;
  private spoken: readonly string[] = [];
  private pointed: string | null = null;
  private saying: string | null = null;
  private hint: string | null = null;
  private hintTimer: ReturnType<typeof setTimeout> | null = null;
  private interrupted = false;
  private outside = false;
  private sayingWords: readonly SpokenWord[] = NO_WORDS;
  private activity: { id: string; kind: ActivityKind; written: number } | null = null;
  private noted: string | null = null;
  private notedTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly notedIds = new Set<string>();
  private thinking: ThinkingState = NO_THINKING;
  private thinkingLines: SpokenPart[] = [];
  private thinkingAudio: HTMLAudioElement | null = null;
  private thinkingTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly stops = new AnswerStops((id) => this.deps.dropAnswer(id));
  private stagedTurn: { turn: number; text: string; who: string } | null = null;
  private stagedAudio: HTMLAudioElement | null = null;
  private stagedFrame = 0;
  private stagedTimer: ReturnType<typeof setTimeout> | null = null;
  private typing: string | null = null;

  constructor(
    public deps: VoiceDeps,
    preferences: VoicePreferences,
  ) {
    this.state = initialVoice(preferences);
  }

  readonly getState = (): VoiceState => this.state;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  onLevel(listener: (level: number) => void): () => void {
    this.levelListeners.add(listener);
    return () => {
      this.levelListeners.delete(listener);
    };
  }

  setOutsideSound(on: boolean): void {
    if (this.outside && !on) this.raisedUntil = performance.now() + SOUND_TAIL_MS;
    this.outside = on;
  }

  readonly raised = (): boolean => {
    if (loudness(getSound()) <= 0) return false;
    return this.outside || this.audio !== null || performance.now() < this.raisedUntil || (this.deps.narrated && this.deps.showPlaying());
  };

  async start(): Promise<void> {
    let service: ServiceState = "unreachable";
    try {
      const response = await fetch(voiceUrl(this.deps.recapId), { cache: "no-store" });
      if (response.ok) service = ((await response.json()) as { transcribe?: unknown }).transcribe === true ? "ready" : "off";
    } catch {
      service = "unreachable";
    }
    this.dispatch({ type: "service", service });
    if (service === "ready" && this.deps.narrated) void this.loadThinking();
  }

  private async loadThinking(): Promise<void> {
    try {
      const response = await fetch(`${voiceUrl(this.deps.recapId)}/thinking`, { cache: "no-store" });
      if (response.ok && !this.destroyed) this.thinkingLines = linesFrom(await response.json());
    } catch {
      return;
    }
  }

  readonly getStagedWho = (): string | null => {
    const staged = this.stagedTurn;
    return staged && (staged.turn === this.state.turn || this.typing !== null) ? staged.who : null;
  };

  private getStaged(): { who: string; hearing: boolean } | null {
    const who = this.getStagedWho();
    return who === null ? null : { who, hearing: this.state.phase === "hearing" || this.state.phase === "transcribing" };
  }

  readonly getTyping = (): string | null => this.typing;

  stage(text: string, who: string, clip: SpokenPart | null, typed: boolean, typeMs = 0): void {
    if (this.destroyed) return;
    this.stopStaged();
    if (typed && typeMs > 0) {
      const wasPlaying = this.deps.showPlaying();
      this.deps.stopBridge();
      this.deps.leave(null);
      this.stagedTurn = { turn: this.state.turn + 1, text, who };
      let shown = 0;
      const step = () => {
        shown = Math.min(text.length, shown + 1);
        this.typing = text.slice(0, shown);
        this.notify();
        if (shown < text.length) {
          this.stagedTimer = setTimeout(step, typeMs);
          return;
        }
        this.stagedTimer = setTimeout(() => {
          this.stagedTimer = null;
          this.typing = null;
          this.dispatch({ type: "typed", text });
          if (wasPlaying) this.interrupted = true;
        }, STAGED_SEND_MS);
      };
      this.stagedTimer = setTimeout(step, typeMs);
      return;
    }
    if (typed) {
      this.stagedTurn = { turn: this.state.turn + 1, text, who };
      this.dispatch({ type: "typed", text });
      return;
    }
    this.dispatch({ type: "speechStart" });
    const turn = this.state.turn;
    this.stagedTurn = { turn, text, who };
    this.notify();
    const finish = () => {
      if (this.stagedAudio !== audio && audio !== null) return;
      this.stopStaged();
      if (this.state.turn === turn && this.state.phase === "hearing") this.dispatch({ type: "speechEnd" });
    };
    const audio = clip ? new Audio(recordingUrl(this.deps.recapId, clip.file)) : null;
    const words = clip?.words ?? [];
    const lengthMs = clip?.durationMs || Math.max(1200, text.length * 60);
    const began = performance.now();
    const elapsed = () => (audio ? audio.currentTime * 1000 : performance.now() - began);
    const tick = () => {
      const at = elapsed();
      const inWord = words.length === 0 ? at < lengthMs : words.some((word) => at >= word.startMs - 30 && at <= word.endMs + 30);
      const wobble = 0.5 + 0.5 * Math.abs(Math.sin(at / 47) * Math.cos(at / 113));
      this.setLevel(inWord ? 0.03 + 0.09 * wobble : 0.004);
      this.stagedFrame = requestAnimationFrame(tick);
    };
    this.stagedFrame = requestAnimationFrame(tick);
    if (audio) {
      audio.volume = loudness(getSound());
      this.stagedAudio = audio;
      this.setOutsideSound(true);
      audio.addEventListener("ended", finish);
      audio.addEventListener("error", () => {
        if (this.stagedAudio !== audio) return;
        this.stagedAudio = null;
        this.stagedTimer = setTimeout(finish, lengthMs);
      });
      void audio.play().catch(() => {
        if (this.stagedAudio !== audio) return;
        this.stagedAudio = null;
        this.stagedTimer = setTimeout(finish, lengthMs);
      });
    } else {
      this.stagedTimer = setTimeout(finish, lengthMs);
    }
  }

  private stopStaged(): void {
    if (this.typing !== null) {
      this.typing = null;
      this.notify();
    }
    if (this.stagedFrame) cancelAnimationFrame(this.stagedFrame);
    this.stagedFrame = 0;
    if (this.stagedTimer) clearTimeout(this.stagedTimer);
    this.stagedTimer = null;
    const audio = this.stagedAudio;
    this.stagedAudio = null;
    if (audio) {
      audio.pause();
      this.setOutsideSound(false);
    }
    this.setLevel(0);
  }

  destroy(): void {
    this.destroyed = true;
    this.stopStaged();
    if (this.resumeTimer) clearTimeout(this.resumeTimer);
    if (this.notedTimer) clearTimeout(this.notedTimer);
    if (this.hintTimer) clearTimeout(this.hintTimer);
    if (this.thinkingTimer) clearTimeout(this.thinkingTimer);
    this.stopAudio();
    this.mic?.close();
    this.mic = null;
    this.listeners.clear();
    this.levelListeners.clear();
  }

  readonly getHint = (): string | null => this.hint;

  private setHint(text: string | null): void {
    if (this.hintTimer) clearTimeout(this.hintTimer);
    this.hintTimer = text === null ? null : setTimeout(() => this.setHint(null), HINT_MS);
    if (text === this.hint) return;
    this.hint = text;
    this.notify();
  }

  dispatch(event: VoiceEvent): void {
    if (this.destroyed) return;
    const step = voiceStep(this.state, event);
    const changed = step.state !== this.state;
    const hint = hintFor(this.state, step.state);
    this.state = step.state;
    if (hint !== null) this.setHint(hint);
    else if (event.type === "speechStart") this.setHint(null);
    if (changed) for (const listener of [...this.listeners]) listener();
    for (const effect of step.effects) this.run(effect);
    this.syncMic();
  }

  retry(): void {
    this.mic?.close();
    this.mic = null;
    this.dispatch({ type: "mic", mic: "starting" });
  }

  async unblock(): Promise<void> {
    if (!this.mic) return;
    const running = await this.mic.resume();
    this.dispatch({ type: "mic", mic: running ? "ready" : "blocked" });
  }

  onPlayer(playing: boolean): void {
    if (this.wasPlaying && !playing && this.deps.narrated) this.raisedUntil = performance.now() + SOUND_TAIL_MS;
    const started = playing && !this.wasPlaying;
    this.wasPlaying = playing;
    if (started) this.interrupted = false;
    if (started && this.typing !== null) {
      this.stopStaged();
      this.stagedTurn = null;
    }
    if (started && this.getStaged()?.hearing) {
      this.stopStaged();
      this.stagedTurn = null;
      this.dispatch({ type: "stagedStopped" });
    }
    if (started) this.dispatch({ type: "showPlaying" });
    else this.pump();
  }

  onSpeech(id: string, index: number, part: SpokenPart): void {
    this.queue.add(id, index, part);
    this.follow();
  }

  onQuestions(questions: readonly Question[]): void {
    for (const question of questions) if (question.speech && question.speech.length > 0) this.queue.fill(question.id, question.speech);
    this.settleActivity();
    this.follow();
  }

  onPointer(): void {
    const id = this.state.questionId;
    if (!id || this.deps.showPlaying() || this.deps.find(id)?.status !== "answering") return;
    if (this.state.phase === "thinking" || this.state.phase === "answering") this.pointed = id;
  }

  onVolume(): void {
    if (this.audio) this.audio.volume = loudness(getSound());
  }

  private syncMic(): void {
    const wanted = this.state.service === "ready" && !this.state.muted;
    if (!wanted) {
      if (this.mic) {
        this.mic.close();
        this.mic = null;
        this.setLevel(0);
        this.dispatch({ type: "mic", mic: "starting" });
      }
      return;
    }
    if (this.mic || this.opening || this.state.mic !== "starting") return;
    this.opening = true;
    void this.openMic().finally(() => {
      this.opening = false;
      if (!this.destroyed) this.syncMic();
    });
  }

  private async openMic(): Promise<void> {
    let mic: Microphone;
    try {
      mic = await Microphone.open(
        (event) => this.onListener(event),
        this.raised,
        () => {
          if (this.mic !== mic) return;
          this.mic = null;
          this.dispatch({ type: "mic", mic: "failed" });
        },
      );
    } catch (error) {
      this.dispatch({ type: "mic", mic: error instanceof MicError ? error.kind : "failed" });
      return;
    }
    const wanted = this.state.service === "ready" && !this.state.muted;
    if (this.destroyed || !wanted) {
      mic.close();
      return;
    }
    this.mic = mic;
    await Promise.race([mic.resume(), wait(UNBLOCK_WAIT_MS)]);
    if (this.mic !== mic) return;
    mic.onStateChange(() => {
      if (this.mic === mic) this.dispatch({ type: "mic", mic: mic.blocked ? "blocked" : "ready" });
    });
    this.dispatch({ type: "mic", mic: mic.blocked ? "blocked" : "ready" });
  }

  private setLevel(level: number): void {
    for (const listener of [...this.levelListeners]) listener(level);
  }

  private onListener(event: ListenerEvent): void {
    if (this.destroyed) return;
    switch (event.type) {
      case "level":
        return this.setLevel(event.level);
      case "maybe":
        this.pending = this.deps.mark();
        return;
      case "start":
        return this.dispatch({ type: "speechStart" });
      case "dropped":
        this.pending = null;
        return this.dispatch({ type: "speechDropped" });
      case "end": {
        const turn = this.state.turn;
        this.recordings.set(turn, { samples: event.samples, sampleRate: event.sampleRate });
        this.dispatch({ type: "speechEnd" });
        if (this.state.turn === turn && this.state.phase !== "transcribing") this.recordings.delete(turn);
        return;
      }
    }
  }

  private run(effect: VoiceEffect): void {
    switch (effect.type) {
      case "listen":
        this.mic?.listener.setOpen(effect.open);
        return;
      case "leaveShow":
        if (this.deps.showPlaying()) this.interrupted = true;
        this.moments.set(effect.turn, this.deps.leave(this.pending));
        this.pending = null;
        return;
      case "stopAnswer":
        this.deps.stopBridge();
        return this.stopAudio();
      case "silence":
        return this.stopAudio();
      case "transcribe":
        return void this.transcribe(effect.turn);
      case "ask":
        return void this.ask(effect.turn, effect.text);
      case "resumeIn":
        if (this.resumeTimer) clearTimeout(this.resumeTimer);
        this.resumeTimer = setTimeout(() => {
          this.resumeTimer = null;
          this.dispatch({ type: "resume" });
        }, effect.ms);
        return;
      case "cancelResume":
        if (this.resumeTimer) clearTimeout(this.resumeTimer);
        this.resumeTimer = null;
        return;
      case "backToShow":
        if (this.interrupted) this.deps.back(effect.exact);
        return;
      case "goOn":
        this.interrupted = false;
        return this.deps.goOn();
    }
  }

  private stopAudio(): void {
    this.think({ type: "interrupted" });
    this.say(null);
    this.setNoted(null);
    this.activity = null;
    this.stops.drop(this.current);
    if (this.current) this.queue.skip(this.current);
    this.current = null;
    const audio = this.audio;
    this.audio = null;
    if (audio) {
      audio.pause();
      this.raisedUntil = performance.now() + SOUND_TAIL_MS;
    }
  }

  private async transcribe(turn: number): Promise<void> {
    const staged = this.stagedTurn;
    if (staged && staged.turn === turn) {
      await wait(STAGED_TRANSCRIBE_MS);
      if (this.stagedTurn !== staged || this.state.turn !== turn || this.state.phase !== "transcribing") return;
      return this.dispatch({ type: "transcript", turn, text: staged.text });
    }
    const recording = this.recordings.get(turn);
    this.recordings.delete(turn);
    if (!recording) return this.dispatch({ type: "transcribeFailed", turn, reason: "The recording was lost. Speak again." });
    const bytes = uploadWav(recording.samples, recording.sampleRate, MAX_UPLOAD_BYTES);
    let response: Response;
    try {
      response = await fetch(transcribeUrl(this.deps.recapId), { method: "POST", headers: { "content-type": "audio/wav" }, body: new Blob([bytes.buffer as ArrayBuffer], { type: "audio/wav" }) });
    } catch {
      return this.dispatch({ type: "transcribeFailed", turn, reason: UNREACHABLE });
    }
    const body = (await response.json().catch(() => null)) as { text?: unknown } | null;
    if (response.ok && typeof body?.text === "string") return this.dispatch({ type: "transcript", turn, text: body.text });
    this.dispatch({ type: "transcribeFailed", turn, reason: errorIn(body) ?? `RECAPP could not write down what you said (${response.status}).` });
  }

  private async ask(turn: number, text: string): Promise<void> {
    const at = this.moments.get(turn) ?? null;
    this.moments.delete(turn);
    const sending = this.deps.ask(text, at).catch(() => ({ ok: false as const, error: UNREACHABLE }));
    if (this.state.turn === turn && this.state.phase === "thinking" && !this.deps.showPlaying() && this.stagedTurn?.turn !== turn) {
      this.think({ type: "asked", spoken: true, lines: this.thinkingLines.length, voiced: this.thinkingLines.length > 0 && loudness(getSound()) > 0, about: aboutOf(at), pick: Math.random() });
    }
    const outcome = await sending;
    if (!outcome.ok) return this.dispatch({ type: "askFailed", turn, reason: outcome.error });
    this.dispatch({ type: "asked", turn, id: outcome.id });
    if (this.state.questionId === outcome.id) this.current = outcome.id;
    else this.stops.drop(outcome.id);
    this.follow();
  }

  private follow(): void {
    const id = this.state.questionId;
    if (!id) return;
    const question = this.deps.find(id);
    if (question && this.state.phase === "thinking" && question.answer !== "") this.dispatch({ type: "answerStarted", id });
    this.pump();
  }

  private pump(): void {
    const id = this.current;
    if (!id || this.audio || this.destroyed) return;
    if (this.state.phase !== "thinking" && this.state.phase !== "answering") return;
    if (this.deps.showPlaying() || answerWaits(this.thinking)) return;
    const part = this.queue.next(id);
    if (part) {
      this.think({ type: "answer" });
      return this.play(id, part);
    }
    const question = this.deps.find(id);
    if (!question || (question.status !== "done" && question.status !== "failed")) return;
    this.current = null;
    this.dispatch({ type: "answerFinished", id, failed: question.status === "failed", moved: this.pointed === id || this.deps.acted(question), goOn: question.goOn === true });
  }

  private play(id: string, part: SpokenPart): void {
    const audio = new Audio(recordingUrl(this.deps.recapId, part.file));
    audio.volume = loudness(getSound());
    this.audio = audio;
    this.say(part.text, part.words ?? NO_WORDS);
    const done = (event?: unknown) => {
      if (this.audio !== audio) return;
      this.audio = null;
      window.dispatchEvent(new CustomEvent(PART_ENDED, { detail: { id, file: part.file } }));
      if (event instanceof Event && event.type === "ended") {
        this.spoken = [...this.spoken, part.file];
        for (const listener of [...this.listeners]) listener();
      }
      this.raisedUntil = performance.now() + SOUND_TAIL_MS;
      this.queue.advance(id);
      this.pump();
    };
    audio.addEventListener("ended", done);
    audio.addEventListener("error", done);
    void audio.play().catch(done);
    if (this.state.phase === "thinking") this.dispatch({ type: "answerStarted", id });
  }

  private think(event: ThinkingEvent): void {
    const step = thinkingStep(this.thinking, event);
    this.thinking = step.state;
    for (const effect of step.effects) this.runThinking(effect);
  }

  private runThinking(effect: ThinkingEffect): void {
    switch (effect.type) {
      case "play": {
        const line = this.thinkingLines[effect.line];
        if (!line) return this.think({ type: "ended", turn: effect.turn });
        const audio = new Audio(recordingUrl(this.deps.recapId, line.file));
        audio.volume = loudness(getSound());
        this.audio = audio;
        this.thinkingAudio = audio;
        this.say(line.text, line.words ?? NO_WORDS);
        const done = () => {
          if (this.thinkingAudio !== audio) return;
          this.thinkingAudio = null;
          if (this.audio === audio) this.audio = null;
          this.raisedUntil = performance.now() + SOUND_TAIL_MS;
          this.think({ type: "ended", turn: effect.turn });
        };
        audio.addEventListener("ended", done);
        audio.addEventListener("error", done);
        void audio.play().catch(done);
        return;
      }
      case "show":
        this.say(THINKING_LINES[effect.line] ?? null);
        if (this.thinkingTimer) clearTimeout(this.thinkingTimer);
        this.thinkingTimer = setTimeout(() => {
          this.thinkingTimer = null;
          this.think({ type: "ended", turn: effect.turn });
        }, effect.ms);
        return;
      case "stop": {
        if (this.thinkingTimer) clearTimeout(this.thinkingTimer);
        this.thinkingTimer = null;
        const audio = this.thinkingAudio;
        this.thinkingAudio = null;
        if (!audio) return;
        audio.pause();
        if (this.audio === audio) this.audio = null;
        this.raisedUntil = performance.now() + SOUND_TAIL_MS;
        return;
      }
      case "hide":
        if (this.thinkingTimer) clearTimeout(this.thinkingTimer);
        this.thinkingTimer = null;
        if (this.saying !== null && (THINKING_LINES as readonly string[]).includes(this.saying)) this.say(null);
        return;
      case "answer":
        return this.pump();
    }
  }

  leaving(): void {
    this.stops.drop(this.current);
  }

  readonly getSpoken = (): readonly string[] => this.spoken;

  readonly getSaying = (): string | null => this.saying;

  readonly getActivity = (): ActivityKind | null => (this.activity && this.activity.id === this.state.questionId ? this.activity.kind : null);

  readonly getNoted = (): string | null => this.noted;

  private notify(): void {
    for (const listener of [...this.listeners]) listener();
  }

  onActivity(id: string, kind: ActivityKind): void {
    if (id !== this.state.questionId) return;
    this.activity = { id, kind, written: this.deps.find(id)?.answer.length ?? 0 };
    this.notify();
  }

  onChange(change: { id: string; text: string; questionId: string | null; status: string; removed?: boolean }): void {
    if (change.removed || change.status !== "noted" || change.questionId === null || change.questionId !== this.state.questionId || this.notedIds.has(change.id)) return;
    this.notedIds.add(change.id);
    if (this.activity?.kind === "change") this.activity = null;
    this.setNoted(change.text);
  }

  private setNoted(text: string | null): void {
    if (this.notedTimer) clearTimeout(this.notedTimer);
    this.notedTimer = text === null ? null : setTimeout(() => this.setNoted(null), NOTED_MS);
    if (text === this.noted) return;
    this.noted = text;
    this.notify();
  }

  private settleActivity(): void {
    const activity = this.activity;
    if (!activity) return;
    const question = this.deps.find(activity.id);
    if (activity.id === this.state.questionId && question && question.status === "answering" && question.answer.length <= activity.written) return;
    this.activity = null;
    this.notify();
  }

  readonly getSayingWords = (): readonly SpokenWord[] => this.sayingWords;

  elapsedMs(): number | null {
    return this.audio ? this.audio.currentTime * 1000 : null;
  }

  private say(text: string | null, words: readonly SpokenWord[] = NO_WORDS): void {
    if (text === this.saying && words === this.sayingWords) return;
    this.saying = text;
    this.sayingWords = words;
    for (const listener of [...this.listeners]) listener();
  }
}
