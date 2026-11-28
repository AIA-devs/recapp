import { useEffect, useRef } from "react";

export type SphereMood = "idle" | "listening" | "hearing" | "thinking" | "speaking" | "preparing";

interface Dot {
  x: number;
  y: number;
  r: number;
  light: number;
}

const EDGE = 0.93;
const DIM = 0.15;
const FADE_MS = 200;
const FADE_REDUCED_MS = 700;
const STILL: ReadonlySet<SphereMood> = new Set(["idle"]);

function dotsOf(size: number, pitch: number): Dot[] {
  const count = Math.round(size / pitch);
  const half = size / 2;
  const dots: Dot[] = [];
  for (let column = 0; column < count; column++) {
    for (let row = 0; row < count; row++) {
      const cx = pitch * (column + 0.5);
      const cy = pitch * (row + 0.5);
      const x = (cx - half) / half;
      const y = (cy - half) / half;
      const r = Math.hypot(x, y);
      if (r > EDGE) continue;
      const front = Math.sqrt(Math.max(0, 1 - r * r));
      const light = Math.min(1, Math.max(0, 0.55 - 0.35 * x - 0.4 * y + 0.35 * front));
      dots.push({ x: cx, y: cy, r, light });
    }
  }
  return dots;
}

function smooth(edge0: number, edge1: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function fieldOf(mood: SphereMood, dot: Dot, nx: number, ny: number, t: number, level: number): number {
  switch (mood) {
    case "idle":
      return 0.36 + 0.22 * (1 - dot.r * dot.r);
    case "preparing": {
      const phase = (((nx + ny) / 0.7 + t * 0.2) % 1 + 1) % 1;
      return phase < 0.5 ? 0.55 + 0.45 * dot.light : 0.14;
    }
    case "listening":
    case "hearing": {
      const speed = mood === "hearing" ? 1.3 : 0.45;
      const strength = mood === "hearing" ? 0.45 + 0.55 * Math.min(1, level * 6) : 0.55;
      const wave = Math.max(0, Math.cos(2 * Math.PI * (dot.r / 0.42 - t * speed)));
      return DIM + strength * wave * wave;
    }
    case "thinking": {
      let sum = 0;
      for (let k = 0; k < 3; k++) {
        const angle = (k * 2 * Math.PI) / 3;
        const cx = 0.48 * Math.cos(t * 0.7 + angle);
        const cy = 0.48 * Math.sin(t * 0.93 + angle + 0.6);
        const distance = (nx - cx) ** 2 + (ny - cy) ** 2;
        sum += Math.exp(-distance / 0.05);
      }
      return Math.min(1, DIM + 0.8 * sum);
    }
    case "speaking": {
      const envelope = level > 0 ? Math.min(1, level) : 0.35 + 0.4 * Math.abs(Math.sin(t * 5.1) * Math.sin(t * 1.7 + 1));
      const reach = 0.16 + 0.6 * envelope;
      const inside = 1 - smooth(reach - 0.08, reach + 0.08, Math.abs(ny));
      return DIM + (0.8 - 0.15 * Math.abs(nx)) * inside;
    }
  }
}

function reducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function Sphere({
  size,
  pitch,
  dot,
  mood,
  accent = false,
  level,
  className,
  testId,
}: {
  size: number;
  pitch: number;
  dot: number;
  mood: SphereMood;
  accent?: boolean;
  level?: () => number;
  className?: string;
  testId?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef<{ from: SphereMood; to: SphereMood; since: number; dots: Dot[]; key: string }>({ from: mood, to: mood, since: 0, dots: [], key: "" });
  const levelRef = useRef(level);
  levelRef.current = level;

  useEffect(() => {
    const current = state.current;
    if (current.to !== mood) {
      current.from = current.to;
      current.to = mood;
      current.since = performance.now();
    }
  }, [mood]);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;
    const key = `${size}:${pitch}`;
    if (state.current.key !== key) state.current = { ...state.current, dots: dotsOf(size, pitch), key };
    const ratio = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    element.width = Math.round(size * ratio);
    element.height = Math.round(size * ratio);
    const half = size / 2;
    const still = reducedMotion();
    const fadeMs = still ? FADE_REDUCED_MS : FADE_MS;
    const begun = performance.now();
    let frame = 0;

    const draw = (now: number) => {
      const { from, to, since, dots } = state.current;
      const t = still ? 0 : (now - begun) / 1000;
      const mix = since === 0 ? 1 : Math.min(1, (now - since) / fadeMs);
      const heard = levelRef.current?.() ?? 0;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, size, size);
      context.fillStyle = getComputedStyle(element).color;
      for (const point of dots) {
        const nx = (point.x - half) / half;
        const ny = (point.y - half) / half;
        const next = fieldOf(to, point, nx, ny, t, heard);
        const alpha = mix >= 1 ? next : fieldOf(from, point, nx, ny, t, heard) * (1 - mix) + next * mix;
        context.globalAlpha = Math.min(1, Math.max(0, alpha));
        context.fillRect(point.x - dot / 2, point.y - dot / 2, dot, dot);
      }
      context.globalAlpha = 1;
      const moving = !still && !(STILL.has(to) && mix >= 1);
      if (moving || mix < 1) frame = requestAnimationFrame(draw);
    };

    const start = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };
    start();
    const onVisible = () => {
      if (!document.hidden) start();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [size, pitch, dot, mood, accent]);

  return (
    <canvas
      ref={canvas}
      className={className ? `sphere ${className}` : "sphere"}
      data-mood={mood}
      data-tone={accent ? "accent" : undefined}
      data-testid={testId}
      style={{ width: size, height: size }}
      aria-hidden="true"
    />
  );
}
