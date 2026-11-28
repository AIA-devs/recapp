function bezier(a: number, b: number, t: number): number {
  const u = 1 - t;
  return 3 * u * u * t * a + 3 * u * t * t * b + t * t * t;
}

function bezierSlope(a: number, b: number, t: number): number {
  const u = 1 - t;
  return 3 * u * u * a + 6 * u * t * (b - a) + 3 * t * t * (1 - b);
}

export function cubicBezier(x1: number, y1: number, x2: number, y2: number): (x: number) => number {
  return (x: number) => {
    if (!(x > 0)) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i++) {
      const error = bezier(x1, x2, t) - x;
      if (Math.abs(error) < 1e-7) break;
      const slope = bezierSlope(x1, x2, t);
      if (Math.abs(slope) < 1e-6) break;
      t -= error / slope;
    }
    if (!(t >= 0 && t <= 1) || Math.abs(bezier(x1, x2, t) - x) > 1e-5) {
      let lo = 0;
      let hi = 1;
      t = x;
      for (let i = 0; i < 40; i++) {
        const value = bezier(x1, x2, t);
        if (Math.abs(value - x) < 1e-7) break;
        if (value < x) lo = t;
        else hi = t;
        t = (lo + hi) / 2;
      }
    }
    return bezier(y1, y2, t);
  };
}

export const motionCurve = cubicBezier(0.42, 0, 0.58, 1);
