export const LOOK_WIDTH = 160;
export const LOOK_HEIGHT = 100;
export const SAME_LOOK = 0.012;

export function difference(a: ArrayLike<number>, b: ArrayLike<number>): number {
  if (a.length !== b.length || a.length === 0) return 1;
  let sum = 0;
  let count = 0;
  for (let index = 0; index + 3 < a.length; index += 4) {
    for (let channel = 0; channel < 3; channel++) sum += Math.abs((a[index + channel] ?? 0) - (b[index + channel] ?? 0));
    count += 3;
  }
  return count === 0 ? 1 : sum / (count * 255);
}

export function sameLook(a: ArrayLike<number>, b: ArrayLike<number>, threshold: number = SAME_LOOK): boolean {
  return difference(a, b) <= threshold;
}
