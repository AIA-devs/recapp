import { Listener, type ListenerEvent } from "../../../src/voice/listener.js";
import type { MicState } from "../../../src/voice/view.js";

const BLOCK = 1024;
const PROCESSOR = "recapp-capture";
const WORKLET = `
class RecappCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.block = new Float32Array(${BLOCK});
    this.filled = 0;
  }
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel) return true;
    let offset = 0;
    while (offset < channel.length) {
      const count = Math.min(channel.length - offset, this.block.length - this.filled);
      this.block.set(channel.subarray(offset, offset + count), this.filled);
      this.filled += count;
      offset += count;
      if (this.filled === this.block.length) {
        this.port.postMessage(this.block.slice(0));
        this.filled = 0;
      }
    }
    return true;
  }
}
registerProcessor("${PROCESSOR}", RecappCapture);
`;

export type MicFailure = Exclude<MicState, "starting" | "ready" | "blocked">;

export class MicError extends Error {
  constructor(readonly kind: MicFailure) {
    super(kind);
  }
}

export function micSupport(): "ok" | "insecure" | "unsupported" {
  if (typeof navigator !== "undefined" && typeof navigator.mediaDevices?.getUserMedia === "function") return "ok";
  return window.isSecureContext ? "unsupported" : "insecure";
}

function failureOf(error: unknown): MicFailure {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "missing";
  return "failed";
}

type AudioContextClass = typeof AudioContext;

function contextClass(): AudioContextClass | null {
  const scope = window as unknown as { AudioContext?: AudioContextClass; webkitAudioContext?: AudioContextClass };
  return scope.AudioContext ?? scope.webkitAudioContext ?? null;
}

export class Microphone {
  readonly listener: Listener;
  private closed = false;

  private constructor(
    private readonly stream: MediaStream,
    private readonly context: AudioContext,
    onEvent: (event: ListenerEvent) => void,
    private readonly raised: () => boolean,
  ) {
    this.listener = new Listener(context.sampleRate, onEvent);
  }

  static async open(onEvent: (event: ListenerEvent) => void, raised: () => boolean, onEnded: () => void): Promise<Microphone> {
    const support = micSupport();
    if (support !== "ok") throw new MicError(support);
    const Context = contextClass();
    if (!Context) throw new MicError("unsupported");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }, video: false });
    } catch (error) {
      throw new MicError(failureOf(error));
    }
    let context: AudioContext;
    try {
      context = new Context({ latencyHint: "interactive" });
    } catch {
      for (const track of stream.getTracks()) track.stop();
      throw new MicError("failed");
    }
    const microphone = new Microphone(stream, context, onEvent, raised);
    try {
      await microphone.connect();
    } catch {
      microphone.close();
      throw new MicError("failed");
    }
    for (const track of stream.getAudioTracks()) track.addEventListener("ended", onEnded);
    void context.resume().catch(() => {});
    return microphone;
  }

  get blocked(): boolean {
    return this.context.state !== "running";
  }

  async resume(): Promise<boolean> {
    await this.context.resume().catch(() => {});
    return !this.blocked;
  }

  onStateChange(listener: () => void): void {
    this.context.addEventListener("statechange", listener);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    for (const track of this.stream.getTracks()) track.stop();
    void this.context.close().catch(() => {});
  }

  private feed(chunk: Float32Array): void {
    if (!this.closed) this.listener.feed(chunk, this.raised());
  }

  private async connect(): Promise<void> {
    const source = this.context.createMediaStreamSource(this.stream);
    const silent = this.context.createGain();
    silent.gain.value = 0;
    silent.connect(this.context.destination);
    if (this.context.audioWorklet && typeof AudioWorkletNode !== "undefined") {
      const url = URL.createObjectURL(new Blob([WORKLET], { type: "application/javascript" }));
      try {
        await this.context.audioWorklet.addModule(url);
        const node = new AudioWorkletNode(this.context, PROCESSOR, { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: "explicit" });
        node.port.onmessage = (event: MessageEvent<Float32Array>) => this.feed(event.data);
        source.connect(node);
        node.connect(silent);
        return;
      } catch {
        void 0;
      } finally {
        URL.revokeObjectURL(url);
      }
    }
    const node = this.context.createScriptProcessor(BLOCK, 1, 1);
    node.onaudioprocess = (event) => this.feed(new Float32Array(event.inputBuffer.getChannelData(0)));
    source.connect(node);
    node.connect(silent);
  }
}
