import type { Viewer } from "./viewer.js";

export const GESTURE = {
  double: 400,
  near: 6,
  drag: 4,
  wheelGap: 300,
  wheelRate: 0.0015,
  pinchRate: 0.01,
  lineHeight: 16,
} as const;

interface Pending {
  time: number;
  id: string | null;
  x: number | null;
  y: number | null;
  before: string[];
}

interface Press {
  pointer: number;
  x0: number;
  y0: number;
  x: number;
  y: number;
  shift: boolean;
  mode: "press" | "pan" | "rect";
  before: string[];
}

interface Pinch {
  distance: number;
  x: number;
  y: number;
}

export class Input {
  private readonly cleanups: (() => void)[] = [];
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private press: Press | null = null;
  private pinch: Pinch | null = null;
  private pending: Pending | null = null;
  private lastWheel = -Infinity;
  private mouseDown = false;

  constructor(
    private readonly root: HTMLElement,
    private readonly viewer: Viewer,
    private readonly now: () => number,
  ) {
    root.tabIndex = 0;
    root.style.touchAction = "none";
    root.style.outline = "none";
    this.listen(root, "pointerdown", (e) => this.down(e as PointerEvent));
    this.listen(root, "pointermove", (e) => this.moveTo(e as PointerEvent));
    this.listen(root, "pointerup", (e) => this.up(e as PointerEvent));
    this.listen(root, "pointercancel", (e) => this.cancel(e as PointerEvent));
    this.listen(root, "pointerleave", (e) => {
      if ((e as PointerEvent).pointerType !== "touch" && !this.press) this.viewer.hoverAt(null);
    });
    this.listen(root, "wheel", (e) => this.wheel(e as WheelEvent), { passive: false });
    this.listen(root, "keydown", (e) => this.key(e as KeyboardEvent));
    this.listen(root, "focus", (e) => this.focused(e as FocusEvent));
    this.listen(root, "blur", () => this.viewer.blur());
    this.listen(root, "dblclick", (e) => e.preventDefault());
  }

  private listen(target: EventTarget, type: string, handler: (event: Event) => void, options?: AddEventListenerOptions): void {
    target.addEventListener(type, handler, options);
    this.cleanups.push(() => target.removeEventListener(type, handler, options));
  }

  private local(e: { clientX: number; clientY: number }): { x: number; y: number } {
    const r = this.root.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  private down(e: PointerEvent): void {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const p = this.local(e);
    this.pointers.set(e.pointerId, p);
    try {
      this.root.setPointerCapture(e.pointerId);
    } catch {
      this.mouseDown = true;
    }
    this.mouseDown = true;
    if (this.root.ownerDocument.activeElement !== this.root) this.root.focus({ preventScroll: true });
    if (this.pointers.size === 2) {
      this.press = null;
      this.viewer.showMarquee(null);
      this.pinch = this.pinchOf();
      this.viewer.finish(this.viewer.begin(), "zoom");
      return;
    }
    if (this.pointers.size > 2) return;
    this.press = { pointer: e.pointerId, x0: p.x, y0: p.y, x: p.x, y: p.y, shift: e.shiftKey, mode: "press", before: this.viewer.begin() };
  }

  private pinchOf(): Pinch | null {
    const [a, b] = [...this.pointers.values()];
    if (!a || !b) return null;
    return { distance: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  private moveTo(e: PointerEvent): void {
    const p = this.local(e);
    if (this.pointers.has(e.pointerId)) this.pointers.set(e.pointerId, p);
    if (this.pinch) {
      const next = this.pinchOf();
      if (!next) return;
      this.viewer.panBy(next.x - this.pinch.x, next.y - this.pinch.y);
      this.viewer.zoomAt(next.x, next.y, next.distance / this.pinch.distance);
      this.pinch = next;
      e.preventDefault();
      return;
    }
    const press = this.press;
    if (!press || press.pointer !== e.pointerId) {
      if (e.pointerType !== "touch" && !this.mouseDown) {
        const hit = this.viewer.hit(p.x, p.y);
        this.viewer.hoverAt(hit);
        this.root.style.cursor = hit ? "pointer" : "";
      }
      return;
    }
    if (press.mode === "press" && Math.hypot(p.x - press.x0, p.y - press.y0) > GESTURE.drag) {
      press.mode = press.shift ? "rect" : "pan";
      this.viewer.hoverAt(null);
      if (press.mode === "pan") {
        this.flush();
        this.root.style.cursor = "grabbing";
        this.viewer.finish(press.before, "pan");
      }
    }
    if (press.mode === "pan") this.viewer.panBy(p.x - press.x, p.y - press.y);
    if (press.mode === "rect") this.viewer.showMarquee(this.marquee(press, p));
    press.x = p.x;
    press.y = p.y;
    e.preventDefault();
  }

  private marquee(press: Press, p: { x: number; y: number }) {
    return { x: Math.min(press.x0, p.x), y: Math.min(press.y0, p.y), width: Math.abs(p.x - press.x0), height: Math.abs(p.y - press.y0) };
  }

  private release(e: PointerEvent): void {
    this.pointers.delete(e.pointerId);
    try {
      this.root.releasePointerCapture(e.pointerId);
    } catch {
      this.mouseDown = this.pointers.size > 0;
    }
    this.mouseDown = this.pointers.size > 0;
    if (this.pointers.size < 2) this.pinch = null;
  }

  private up(e: PointerEvent): void {
    const press = this.press;
    const p = this.local(e);
    this.release(e);
    if (!press || press.pointer !== e.pointerId) return;
    this.press = null;
    this.root.style.cursor = "";
    if (press.mode === "pan") return;
    if (press.mode === "rect") {
      this.viewer.showMarquee(null);
      this.flush();
      this.viewer.addAll(this.viewer.enclosed(this.marquee(press, p)));
      this.viewer.finish(press.before, "select");
      return;
    }
    const hit = this.viewer.hit(p.x, p.y);
    this.click(hit?.kind === "back" ? "back" : hit?.kind === "object" ? hit.id : null, press.shift, p.x, p.y);
  }

  private cancel(e: PointerEvent): void {
    this.release(e);
    if (this.press?.pointer === e.pointerId) {
      this.press = null;
      this.viewer.showMarquee(null);
    }
  }

  private flush(): void {
    const pending = this.pending;
    if (!pending) return;
    this.pending = null;
    if (pending.id === null) this.viewer.clear();
    this.viewer.finish(pending.before, "select");
  }

  tick(): void {
    if (this.pending && this.now() - this.pending.time > GESTURE.double) this.flush();
  }

  busy(): boolean {
    return this.pending !== null;
  }

  private click(target: string | "back" | null, shift: boolean, x: number | null, y: number | null): void {
    const now = this.now();
    const pending = this.pending;
    if (pending && now - pending.time <= GESTURE.double && target !== "back" && pending.id === target) {
      const near = x === null || pending.x === null || pending.y === null || y === null || Math.hypot(x - pending.x, y - pending.y) <= GESTURE.near;
      if (near) {
        this.pending = null;
        if (target === null) this.viewer.goBack();
        else this.viewer.openInView(target);
        this.viewer.finish(pending.before, "open");
        return;
      }
    }
    this.flush();
    const before = this.viewer.begin();
    if (target === "back") {
      this.viewer.goBack();
      this.viewer.finish(before, "open");
      return;
    }
    if (target !== null) {
      this.viewer.clickObject(target, shift);
      if (this.viewer.isOpenable(target)) this.pending = { time: now, id: target, x, y, before };
      else this.viewer.finish(before, "select");
      return;
    }
    if (shift) {
      this.viewer.finish(before, "select");
      return;
    }
    if (this.viewer.canGoBack()) {
      this.pending = { time: now, id: null, x, y, before };
      return;
    }
    this.viewer.clear();
    this.viewer.finish(before, "select");
  }

  private wheel(e: WheelEvent): void {
    e.preventDefault();
    const p = this.local(e);
    const unit = e.deltaMode === 1 ? GESTURE.lineHeight : e.deltaMode === 2 ? 400 : 1;
    const dy = e.deltaY * unit;
    if (dy === 0) return;
    const now = this.now();
    if (now - this.lastWheel > GESTURE.wheelGap) {
      this.flush();
      this.viewer.finish(this.viewer.begin(), "zoom");
    }
    this.lastWheel = now;
    this.viewer.zoomAt(p.x, p.y, Math.exp(-dy * (e.ctrlKey ? GESTURE.pinchRate : GESTURE.wheelRate)));
  }

  private key(e: KeyboardEvent): void {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    switch (e.key) {
      case "Tab":
        if (this.viewer.tab(e.shiftKey)) e.preventDefault();
        return;
      case "Enter":
      case " ": {
        const id = this.viewer.focused();
        if (id === null) return;
        e.preventDefault();
        if (e.repeat) return;
        this.click(id, e.shiftKey, null, null);
        return;
      }
      case "Escape": {
        this.flush();
        this.press = null;
        this.viewer.showMarquee(null);
        const before = this.viewer.begin();
        this.viewer.clear();
        this.viewer.finish(before, "select");
        e.preventDefault();
        return;
      }
      case "Backspace": {
        if (!this.viewer.canGoBack()) return;
        e.preventDefault();
        this.flush();
        const before = this.viewer.begin();
        this.viewer.goBack();
        this.viewer.finish(before, "open");
        return;
      }
      default:
        return;
    }
  }

  private focused(e: FocusEvent): void {
    let keyboard = false;
    try {
      keyboard = this.root.matches(":focus-visible");
    } catch {
      keyboard = false;
    }
    if (!keyboard || this.mouseDown) return;
    const from = e.relatedTarget;
    const after = from instanceof Node && (this.root.compareDocumentPosition(from) & 4) !== 0;
    this.viewer.focusEdge(after);
  }

  destroy(): void {
    for (const cleanup of this.cleanups.splice(0)) cleanup();
    this.root.removeAttribute("tabindex");
  }
}
