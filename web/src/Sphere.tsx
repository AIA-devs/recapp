import { useEffect, useRef } from "react";

export type SphereMood = "idle" | "listening" | "hearing" | "thinking" | "speaking" | "preparing" | "muted";

interface Look {
  spin: number;
  breath: number;
  scale: number;
  bright: number;
  back: number;
  speak: number;
  hear: number;
  wave: number;
  scan: number;
  glow: number;
  tint: number;
}

interface Field {
  count: number;
  step: number;
  bx: Float32Array;
  by: Float32Array;
  bz: Float32Array;
  seed: Float32Array;
  sx: Float32Array;
  sy: Float32Array;
  sz: Float32Array;
  side: Float32Array;
  alpha: Float32Array;
  tint: Float32Array;
}

interface Source {
  peak: number;
  value: number;
}

const TAU = Math.PI * 2;
const HALF_PI = Math.PI / 2;
const CAMERA = 3.4;
const BLEED = 0.08;
const TILT = 0.36;
const ROLL = -0.14;
const LIGHT_X = -0.5;
const LIGHT_Y = 0.6;
const LIGHT_Z = 0.62;
const BREATH_HZ = 0.2;
const RATE = 60;
const HISTORY = 200;
const SPEAK_SPEED = 1.45;
const HEAR_SPEED = 1.3;
const AMBIENT = 0.2;
const SHINE = 0.5;
const EASE = 0.42;
const EASE_STILL = 0.55;
const STRIPE = 0.5;
const ASSEMBLE = 0.6;
const ASSEMBLE_SPREAD = 1.4;
const ASSEMBLE_FRONT = 0.3;
const ASSEMBLE_GHOST = 0.16;
const ASSEMBLE_FROM = 0.82;
const PEAK_FALL = 2.5;
const PEAK_FLOOR = 0.04;
const STILL_ANGLE = 0.7;
const ACCENT_FALLBACK = "#7f73ff";
const INK_FALLBACK = "#ededed";

const LOOKS: Record<SphereMood, Look> = {
  idle: { spin: 0.22, breath: 0.024, scale: 1, bright: 0.92, back: 0.24, speak: 0, hear: 0, wave: 0, scan: 0, glow: 0, tint: 0 },
  listening: { spin: 0.13, breath: 0.03, scale: 1.05, bright: 0.86, back: 0.2, speak: 0, hear: 0, wave: 0, scan: 0, glow: 1, tint: 0 },
  hearing: { spin: 0.28, breath: 0.008, scale: 1.03, bright: 0.66, back: 0.18, speak: 0, hear: 1, wave: 0, scan: 0, glow: 0.22, tint: 1 },
  speaking: { spin: 0.34, breath: 0.008, scale: 1, bright: 0.64, back: 0.2, speak: 1, hear: 0, wave: 0, scan: 0, glow: 0, tint: 0 },
  thinking: { spin: 1.15, breath: 0, scale: 0.98, bright: 0.72, back: 0.3, speak: 0, hear: 0, wave: 1, scan: 0, glow: 0, tint: 0 },
  preparing: { spin: 0.16, breath: 0.012, scale: 1, bright: 1, back: 0.24, speak: 0, hear: 0, wave: 0, scan: 1, glow: 0, tint: 0 },
  muted: { spin: 0.04, breath: 0.005, scale: 0.97, bright: 0.36, back: 0.06, speak: 0, hear: 0, wave: 0, scan: 0, glow: 0, tint: 0 },
};

const STILL_BRIGHT: Record<SphereMood, number> = {
  idle: 0.72,
  listening: 0.86,
  hearing: 1,
  thinking: 0.8,
  speaking: 0.94,
  preparing: 0.88,
  muted: 0.34,
};

const KEYS: readonly (keyof Look)[] = ["spin", "breath", "scale", "bright", "back", "speak", "hear", "wave", "scan", "glow", "tint"];

function ease(look: Look, goal: Look, k: number): number {
  let gap = 0;
  for (let i = 0; i < KEYS.length; i++) {
    const key = KEYS[i];
    if (!key) continue;
    const difference = goal[key] - look[key];
    gap = Math.max(gap, Math.abs(difference));
    look[key] += difference * k;
  }
  return gap;
}

function hash(n: number): number {
  const h = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return h - Math.floor(h);
}

function smooth(edge0: number, edge1: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function fieldOf(step: number): Field {
  const rings = Math.max(4, Math.round(Math.PI / step));
  const counts: number[] = [];
  let count = 0;
  for (let ring = 0; ring < rings; ring++) {
    const lat = -HALF_PI + ((ring + 0.5) * Math.PI) / rings;
    const n = Math.max(1, Math.round((TAU * Math.cos(lat) * rings) / Math.PI));
    counts.push(n);
    count += n;
  }
  const make = () => new Float32Array(count);
  const field: Field = { count, step: Math.PI / rings, bx: make(), by: make(), bz: make(), seed: make(), sx: make(), sy: make(), sz: make(), side: make(), alpha: make(), tint: make() };
  let index = 0;
  for (let ring = 0; ring < rings; ring++) {
    const lat = -HALF_PI + ((ring + 0.5) * Math.PI) / rings;
    const n = counts[ring] ?? 1;
    const y = Math.sin(lat);
    const c = Math.cos(lat);
    for (let j = 0; j < n; j++) {
      const lon = (TAU * (j + (ring % 2) * 0.5)) / n;
      field.bx[index] = c * Math.cos(lon);
      field.by[index] = y;
      field.bz[index] = c * Math.sin(lon);
      field.seed[index] = hash(index + 1);
      index++;
    }
  }
  return field;
}

function tokenOf(element: Element, name: string, fallback: string): string {
  const value = getComputedStyle(element).getPropertyValue(name).trim();
  return value === "" ? fallback : value;
}

function rgbOf(color: string): [number, number, number] {
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color)?.[1];
  if (hex) {
    const full = hex.length === 3 ? hex.replace(/./g, (c) => c + c) : hex;
    return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
  }
  const parts = /rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(color);
  if (parts) return [Number(parts[1]), Number(parts[2]), Number(parts[3])];
  return [127, 115, 255];
}

function sample(history: Float32Array, head: number, delay: number): number {
  const at = delay * RATE;
  const whole = Math.floor(at);
  if (whole >= HISTORY - 1) return 0;
  const a = history[(head - whole + HISTORY) % HISTORY] ?? 0;
  const b = history[(head - whole - 1 + HISTORY) % HISTORY] ?? 0;
  return a + (b - a) * (at - whole);
}

function speechAt(t: number): number {
  const phrase = Math.floor(t / 2.4);
  const local = t - phrase * 2.4;
  const length = 2.4 * (0.68 + 0.22 * hash(phrase));
  const gate = smooth(0, 0.1, local) * (1 - smooth(length - 0.16, length, local));
  const syllable = 0.5 + 0.5 * Math.sin(TAU * (4.2 * t + 0.4 * Math.sin(TAU * 0.7 * t)));
  const word = 0.62 + 0.38 * Math.sin(TAU * 1.3 * t + hash(phrase + 3) * 6);
  return gate * (0.2 + 0.8 * syllable * syllable) * word * (0.72 + 0.28 * hash(phrase + 7));
}

function heard(source: Source, raw: number, dt: number): number {
  const value = Number.isFinite(raw) ? Math.max(0, raw) : 0;
  source.peak = Math.max(value, source.peak * Math.exp(-dt / PEAK_FALL));
  const level = Math.min(1, value / Math.max(PEAK_FLOOR, source.peak));
  return Math.max(0, (level - 0.08) / 0.92);
}

function follow(source: Source, target: number, dt: number): number {
  const tau = target > source.value ? 0.035 : 0.13;
  source.value += (target - source.value) * (1 - Math.exp(-dt / tau));
  return source.value;
}

function reducedQuery(): MediaQueryList | null {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
}

export function Sphere({
  size,
  span,
  pitch,
  dot,
  mood,
  accent = false,
  level,
  speech,
  className,
  testId,
}: {
  size: number;
  span: number;
  pitch: number;
  dot: number;
  mood: SphereMood;
  accent?: boolean;
  level?: () => number;
  speech?: () => number;
  className?: string;
  testId?: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ mood, accent, level, speech });
  live.current.mood = mood;
  live.current.accent = accent;
  live.current.level = level;
  live.current.speech = speech;
  const wake = useRef<() => void>(() => undefined);
  const bleed = Math.ceil(span * BLEED);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context) return;

    const extent = size + bleed * 2;
    const half = extent / 2;
    const focal = Math.max(1, span / 2) * Math.sqrt(CAMERA * CAMERA - 1);
    const field = fieldOf(Math.max(0.04, (pitch * (CAMERA - 1)) / focal));
    const unit = (dot / pitch) * field.step;
    const ripple = 6 + 4 * Math.min(1, Math.max(0, (size - 40) / 200));
    const ink = tokenOf(element, "--color-ink", INK_FALLBACK);
    const accentColor = tokenOf(element, "--color-accent", ACCENT_FALLBACK);
    const [red, green, blue] = rgbOf(accentColor);
    const halo = context.createRadialGradient(half, half * 0.96, 0, half, half, half);
    halo.addColorStop(0, `rgba(${red}, ${green}, ${blue}, 0.55)`);
    halo.addColorStop(0.5, `rgba(${red}, ${green}, ${blue}, 0.22)`);
    halo.addColorStop(1, `rgba(${red}, ${green}, ${blue}, 0)`);

    const query = reducedQuery();
    let still = query?.matches ?? false;
    const goal: Look = { ...LOOKS[live.current.mood] };
    const look: Look = { ...goal };
    const spoken = new Float32Array(HISTORY);
    const listened = new Float32Array(HISTORY);
    const speechSource: Source = { peak: 0, value: 0 };
    const micSource: Source = { peak: 0, value: 0 };
    let head = 0;
    let pending = 0;
    let time = 0;
    let angle = STILL_ANGLE;
    let assembling = !still && live.current.mood === "preparing" ? 0 : -1;
    let ratio = 0;
    let last = 0;
    let frame = 0;
    let shown = true;

    const aim = () => {
      const { mood: wanted, accent: marked } = live.current;
      const base = LOOKS[wanted];
      goal.spin = still ? 0 : base.spin;
      goal.breath = still ? 0 : base.breath;
      goal.scale = still ? 1 : base.scale;
      goal.bright = still ? STILL_BRIGHT[wanted] : base.bright;
      goal.back = base.back;
      goal.speak = still ? 0 : base.speak;
      goal.hear = still ? 0 : base.hear;
      goal.wave = still ? 0 : base.wave;
      goal.scan = still ? 0 : base.scan;
      goal.glow = base.glow;
      goal.tint = marked || base.tint > 0 ? 1 : 0;
    };
    aim();
    ease(look, goal, 1);

    const fit = () => {
      const next = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
      if (next === ratio) return;
      ratio = next;
      element.width = Math.round(extent * ratio);
      element.height = Math.round(extent * ratio);
    };

    const compute = (dt: number) => {
      const source = live.current.speech;
      const speaking = follow(speechSource, source ? heard(speechSource, source(), dt) : speechAt(time), dt);
      const mic = live.current.level;
      const hearing = follow(micSource, mic ? heard(micSource, mic(), dt) : speechAt(time * 1.1 + 7.3), dt);
      pending += dt;
      while (pending >= 1 / RATE) {
        pending -= 1 / RATE;
        head = (head + 1) % HISTORY;
        spoken[head] = speaking;
        listened[head] = hearing;
      }

      const cs = Math.cos(angle);
      const sn = Math.sin(angle);
      const tilt = still ? TILT : TILT + 0.05 * Math.sin(time * 0.21);
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);
      const cr = Math.cos(ROLL);
      const sr = Math.sin(ROLL);
      const radius = look.scale * (1 + look.breath * Math.sin(time * TAU * BREATH_HZ));
      const turn = time * 0.55;
      const ax = 0.38 * Math.sin(turn);
      const ay = 0.925;
      const az = 0.38 * Math.cos(turn);
      const cycle = (time / 1.5) % 1;
      const band1 = -1.3 + 2.6 * cycle;
      const band2 = -1.3 + 2.6 * ((cycle + 0.5) % 1);
      const shift = time * 0.2;
      const outward = time * SPEAK_SPEED * ripple;
      const inward = time * HEAR_SPEED * ripple;
      const calm = still ? 0.4 : 0;
      const forming = assembling >= 0 && assembling < ASSEMBLE + ASSEMBLE_SPREAD;
      const { bx, by, bz, seed, sx, sy, sz, side, alpha, tint } = field;

      for (let i = 0; i < field.count; i++) {
        const px = bx[i] ?? 0;
        const py = by[i] ?? 0;
        const pz = bz[i] ?? 0;
        const x1 = px * cs + pz * sn;
        const z1 = pz * cs - px * sn;
        const y2 = py * ct - z1 * st;
        const z = py * st + z1 * ct;
        const x = x1 * cr - y2 * sr;
        const y = x1 * sr + y2 * cr;
        let lift = 0;
        let glint = 0;
        let accentDot = 0;

        if (look.speak > 0.002 || look.hear > 0.002) {
          const away = Math.acos(z < -1 ? -1 : z > 1 ? 1 : z);
          if (look.speak > 0.002) {
            const e = look.speak * sample(spoken, head, away / SPEAK_SPEED);
            const c = Math.sin(away * ripple - outward);
            const crest = c > 0 ? c * c * c : 0;
            lift += e * (0.035 + 0.075 * crest);
            glint += e * (0.14 + 0.9 * crest);
            accentDot += e * look.tint * crest;
          }
          if (look.hear > 0.002) {
            const e = look.hear * sample(listened, head, Math.abs(HALF_PI - away) / HEAR_SPEED);
            const c = Math.sin(away * ripple + inward);
            const crest = c > 0 ? c * c * c : 0;
            lift += e * (0.015 + 0.07 * crest);
            glint += e * (0.1 + 0.85 * crest);
            accentDot += e * look.tint * crest * 1.3;
          }
        }

        if (look.wave > 0.002) {
          const u = x * ax + y * ay + z * az;
          const d1 = (u - band1) * 5.5;
          const d2 = (u - band2) * 5.5;
          const b = Math.exp(-d1 * d1) + Math.exp(-d2 * d2);
          lift += look.wave * 0.06 * b;
          glint += look.wave * 0.85 * b;
          accentDot += look.wave * look.tint * b;
        }

        let lit = 0;
        if (look.scan > 0.002) {
          const v = Math.cos(TAU * (((x - y) * 0.7071) / STRIPE + shift));
          lit = smooth(-0.15, 0.45, v);
          lift += look.scan * 0.012 * lit;
        }

        const near = z > 0 ? z : 0;
        lift *= 0.3 + 0.7 * near;
        let r = radius + lift;
        let fade = 1;
        if (forming) {
          const order = (1 - ASSEMBLE_FRONT) * (seed[i] ?? 0) + ASSEMBLE_FRONT * (0.5 - 0.5 * z);
          const a = Math.min(1, Math.max(0, (assembling - order * ASSEMBLE_SPREAD) / ASSEMBLE));
          const e = 1 - (1 - a) * (1 - a) * (1 - a);
          r *= ASSEMBLE_FROM + (1 - ASSEMBLE_FROM) * e;
          fade = ASSEMBLE_GHOST + (1 - ASSEMBLE_GHOST) * a;
          glint += 2.4 * a * (1 - a);
        }

        const k = focal / (CAMERA - z * r);
        sx[i] = half + x * r * k;
        sy[i] = half - y * r * k;
        sz[i] = z;
        const depth = (z + 1) * 0.5;
        const lambert = x * LIGHT_X + y * LIGHT_Y + z * LIGHT_Z;
        const facing = lambert > 0 ? lambert : 0;
        const light = AMBIENT + (1 - AMBIENT) * facing;
        const shine = facing * facing * facing * facing;
        let a = z >= 0 ? light * (0.22 + 0.78 * z) + SHINE * shine * shine * shine : look.back * (1 + z) * 0.8;
        if (look.scan > 0.002) {
          const scanned = z >= 0 ? (0.3 + 0.7 * z) * (0.12 + 0.88 * lit * (0.45 + 0.55 * light)) : look.back * (1 + z) * (0.4 + 0.8 * lit);
          a += (scanned - a) * look.scan;
        }
        a = look.bright * a + glint * (z >= 0 ? 0.25 + 0.75 * z : look.back * 0.6);
        a = Math.min(1, a * fade);
        alpha[i] = a;
        side[i] = unit * r * k * (0.4 + 0.6 * depth * depth) * (0.86 + 0.24 * facing) * (1 + 1.6 * lift);
        accentDot += (look.glow * 0.24 + calm * look.tint) * near * near;
        tint[i] = Math.min(1, accentDot) * a;
      }
    };

    const paint = () => {
      const { sx, sy, sz, side, alpha, tint } = field;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, extent, extent);
      if (look.glow > 0.01) {
        context.globalAlpha = look.glow * (0.32 + 0.06 * Math.sin(time * TAU * BREATH_HZ));
        context.fillStyle = halo;
        context.fillRect(0, 0, extent, extent);
      }
      for (let pass = 0; pass < 2; pass++) {
        const front = pass === 1;
        context.fillStyle = ink;
        for (let i = 0; i < field.count; i++) {
          if (((sz[i] ?? 0) >= 0) !== front) continue;
          const a = alpha[i] ?? 0;
          if (a < 0.008) continue;
          const s = side[i] ?? 0;
          context.globalAlpha = a;
          context.fillRect((sx[i] ?? 0) - s / 2, (sy[i] ?? 0) - s / 2, s, s);
        }
        if (look.tint < 0.01 && look.glow < 0.01) continue;
        context.fillStyle = accentColor;
        for (let i = 0; i < field.count; i++) {
          if (((sz[i] ?? 0) >= 0) !== front) continue;
          const a = tint[i] ?? 0;
          if (a < 0.01) continue;
          const s = side[i] ?? 0;
          context.globalAlpha = a;
          context.fillRect((sx[i] ?? 0) - s / 2, (sy[i] ?? 0) - s / 2, s, s);
        }
      }
      context.globalAlpha = 1;
    };

    const draw = (now: number) => {
      frame = 0;
      const dt = last === 0 ? 0 : Math.min(0.05, (now - last) / 1000);
      last = now;
      fit();
      aim();
      const gap = ease(look, goal, 1 - Math.exp(-dt / (still ? EASE_STILL : EASE)));
      if (!still) {
        time += dt;
        angle += look.spin * dt;
        if (assembling >= 0) assembling += dt;
      }
      compute(dt);
      paint();
      if (!still || gap > 0.004 || dt === 0) frame = requestAnimationFrame(draw);
      else last = 0;
    };

    const halt = () => {
      if (frame !== 0) cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    };

    const start = () => {
      if (!shown || document.hidden || frame !== 0) return;
      frame = requestAnimationFrame(draw);
    };

    const onVisible = () => {
      if (document.hidden) halt();
      else start();
    };

    const onMotion = () => {
      still = query?.matches ?? false;
      if (still) assembling = -1;
      start();
    };

    const observer =
      typeof IntersectionObserver === "function"
        ? new IntersectionObserver((entries) => {
            const entry = entries[entries.length - 1];
            if (!entry) return;
            shown = entry.isIntersecting;
            if (shown) start();
            else halt();
          })
        : null;
    observer?.observe(element);
    document.addEventListener("visibilitychange", onVisible);
    query?.addEventListener("change", onMotion);
    wake.current = start;
    start();

    return () => {
      halt();
      wake.current = () => undefined;
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVisible);
      query?.removeEventListener("change", onMotion);
    };
  }, [size, span, bleed, pitch, dot]);

  useEffect(() => {
    wake.current();
  }, [mood, accent]);

  return (
    <canvas
      ref={canvas}
      className={className ? `sphere ${className}` : "sphere"}
      data-mood={mood}
      data-tone={accent ? "accent" : undefined}
      data-testid={testId}
      style={{ width: size + bleed * 2, height: size + bleed * 2, margin: -bleed }}
      aria-hidden="true"
    />
  );
}
