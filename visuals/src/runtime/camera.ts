import { PICTURE } from "../core/picture.js";
import type { Framing } from "../core/template.js";

export interface Viewport {
  width: number;
  height: number;
  top: number;
  pad: number;
}

export interface CameraView {
  cx: number;
  cy: number;
  zoom: number;
}

export const CAMERA = {
  maxScale: PICTURE.maxScale,
  pad: PICTURE.pad,
} as const;

function centre(viewport: Viewport): { x: number; y: number } {
  return { x: viewport.width / 2, y: viewport.top + (viewport.height - viewport.top) / 2 };
}

export function fitView(framing: Framing, viewport: Viewport): CameraView {
  const rect = framing.rect;
  const availableW = Math.max(1, viewport.width - 2 * viewport.pad);
  const availableH = Math.max(1, viewport.height - viewport.top - 2 * viewport.pad);
  const zoomW = availableW / Math.max(1, rect.width);
  const zoomH = availableH / Math.max(1, rect.height);
  const cap = CAMERA.maxScale / Math.max(1e-6, framing.scale);
  const zoom = Math.max(1e-4, Math.min(zoomW, zoomH, cap));
  return { cx: rect.x + rect.width / 2, cy: rect.y + rect.height / 2, zoom };
}

export function interpolateView(a: CameraView, b: CameraView, p: number, viewport: Viewport): CameraView {
  if (p <= 0) return a;
  if (p >= 1) return b;
  const s = centre(viewport);
  const zoom = Math.exp(Math.log(a.zoom) * (1 - p) + Math.log(b.zoom) * p);
  const k = b.zoom / a.zoom;
  if (Math.abs(1 - k) < 1e-3) {
    return { cx: a.cx + (b.cx - a.cx) * p, cy: a.cy + (b.cy - a.cy) * p, zoom };
  }
  const fixedX = s.x + (b.zoom * (a.cx - b.cx)) / (1 - k);
  const fixedY = s.y + (b.zoom * (a.cy - b.cy)) / (1 - k);
  const fx = (fixedX - s.x) / a.zoom + a.cx;
  const fy = (fixedY - s.y) / a.zoom + a.cy;
  return { cx: fx - (fixedX - s.x) / zoom, cy: fy - (fixedY - s.y) / zoom, zoom };
}

export function viewTransform(view: CameraView, viewport: Viewport): { x: number; y: number; scale: number } {
  const s = centre(viewport);
  return { x: s.x - view.cx * view.zoom, y: s.y - view.cy * view.zoom, scale: view.zoom };
}

export function toScreen(view: CameraView, viewport: Viewport, x: number, y: number): { x: number; y: number } {
  const t = viewTransform(view, viewport);
  return { x: t.x + x * t.scale, y: t.y + y * t.scale };
}
