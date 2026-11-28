export interface Size {
  width: number;
  height: number;
}

export interface Rect extends Size {
  left: number;
  top: number;
}

export interface PagePoint {
  x: number;
  y: number;
  inside: boolean;
}

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

export function scaleOf(rect: Size, page: Size): number {
  if (!(rect.width > 0 && rect.height > 0 && page.width > 0 && page.height > 0)) return 0;
  return Math.min(rect.width / page.width, rect.height / page.height);
}

export function toPage(clientX: number, clientY: number, rect: Rect, page: Size): PagePoint | null {
  const scale = scaleOf(rect, page);
  if (scale === 0 || !Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
  const left = rect.left + (rect.width - page.width * scale) / 2;
  const top = rect.top + (rect.height - page.height * scale) / 2;
  const x = (clientX - left) / scale;
  const y = (clientY - top) / scale;
  return {
    x: clamp(Math.round(x), 0, page.width - 1),
    y: clamp(Math.round(y), 0, page.height - 1),
    inside: x >= 0 && x < page.width && y >= 0 && y < page.height,
  };
}

export function toScreen(x: number, y: number, rect: Rect, page: Size): { x: number; y: number } | null {
  const scale = scaleOf(rect, page);
  if (scale === 0) return null;
  return {
    x: rect.left + (rect.width - page.width * scale) / 2 + x * scale,
    y: rect.top + (rect.height - page.height * scale) / 2 + y * scale,
  };
}
