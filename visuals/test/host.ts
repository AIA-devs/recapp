import { Window } from "happy-dom";
import type { Host, MediaWatch } from "../src/runtime/viz.js";
import { estimateMeasure } from "../src/render/measure.js";

export class FakeHost implements Host {
  readonly window = new Window();
  readonly document = this.window.document as unknown as Document;
  time = 0;
  private callbacks = new Map<number, (time: number) => void>();
  private nextHandle = 1;
  private sizeListeners: ((w: number, h: number) => void)[] = [];
  private width: number;
  private height: number;
  readonly mediaState = new Map<string, boolean>();
  private readonly mediaListeners = new Map<string, Set<() => void>>();
  measure = estimateMeasure;

  constructor(width = 1280, height = 720) {
    this.width = width;
    this.height = height;
  }

  now(): number {
    return this.time;
  }

  requestFrame(callback: (time: number) => void): number {
    const handle = this.nextHandle++;
    this.callbacks.set(handle, callback);
    return handle;
  }

  cancelFrame(handle: number): void {
    this.callbacks.delete(handle);
  }

  observeSize(_element: HTMLElement, listener: (w: number, h: number) => void): () => void {
    this.sizeListeners.push(listener);
    listener(this.width, this.height);
    return () => {
      this.sizeListeners = this.sizeListeners.filter((l) => l !== listener);
    };
  }

  media(query: string): MediaWatch {
    return {
      matches: () => this.mediaState.get(query) ?? false,
      subscribe: (listener) => {
        const set = this.mediaListeners.get(query) ?? new Set();
        set.add(listener);
        this.mediaListeners.set(query, set);
        return () => set.delete(listener);
      },
    };
  }

  setMedia(query: string, value: boolean): void {
    this.mediaState.set(query, value);
    for (const listener of this.mediaListeners.get(query) ?? []) listener();
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    for (const listener of this.sizeListeners) listener(width, height);
  }

  get listening(): number {
    return this.sizeListeners.length + [...this.mediaListeners.values()].reduce((n, s) => n + s.size, 0);
  }

  get scheduled(): number {
    return this.callbacks.size;
  }

  frame(ms = 16): void {
    this.time += ms;
    const callbacks = [...this.callbacks.values()];
    this.callbacks.clear();
    for (const callback of callbacks) callback(this.time);
  }

  run(ms: number, step = 16): void {
    let elapsed = 0;
    while (elapsed < ms) {
      const delta = Math.min(step, ms - elapsed);
      this.frame(delta);
      elapsed += delta;
    }
  }

  container(): HTMLElement {
    const div = this.document.createElement("div");
    this.document.body.appendChild(div);
    return div;
  }
}

export function picture(root: Element): string {
  const out: string[] = [];
  const walk = (el: Element, depth: number) => {
    if (el.getAttribute("visibility") === "hidden" || el.getAttribute("opacity") === "0") return;
    if (el.tagName.toLowerCase() === "style" || el.tagName.toLowerCase() === "defs") return;
    const attrs = [...el.attributes]
      .filter((a) => a.name !== "data-id" || depth >= 0)
      .map((a) => `${a.name}=${a.value.replace(/\brv\d+s(?=\d)/g, "rv#s")}`)
      .sort()
      .join(" ");
    const text = el.children.length === 0 ? (el.textContent ?? "") : "";
    out.push(`${el.tagName}[${attrs}]${text}`);
    for (const child of [...el.children]) walk(child, depth + 1);
  };
  walk(root, 0);
  return out.join("\n");
}
