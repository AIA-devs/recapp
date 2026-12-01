import type { Rect } from "../../core/template.js";
import { Polyline, sampleCubics, type Cubic, type Point } from "../../layout/geometry.js";
import { barHeight, baselineOf, xOf, type RangeLayout } from "./layout.js";
import type { RangeModel } from "./model.js";
import type { Side } from "./types.js";

const CLEAR = 5;
const SPOT = 12;

function hits(rect: Rect, x: number, y0: number, y1: number): boolean {
  return x > rect.x - CLEAR && x < rect.x + rect.width + CLEAR && Math.max(y0, y1) > rect.y - CLEAR && Math.min(y0, y1) < rect.y + rect.height + CLEAR;
}

interface Reach {
  lo: number;
  hi: number;
}

function corridor(layout: RangeLayout, tile: Rect, from: Point, reach: Reach, extra: readonly Rect[], title: Rect[], drawn: ReadonlySet<string>): number {
  const plot = layout.plot;
  const obstacles: Rect[] = [...title, ...extra, plot.quantity];
  for (const box of plot.bands.values()) if (box.extent && drawn.has(box.id)) obstacles.push(box.extent);
  for (const row of layout.rows.values()) if (drawn.has(row.id)) obstacles.push(row.rect);
  for (const [id, ghost] of layout.ghosts) if (drawn.has(id)) obstacles.push(ghost);
  const top = tile.y + tile.height + SPOT;
  const target = tile.x + tile.width / 2;
  const search = (lo: number, hi: number): number | null => {
    let best: number | null = null;
    let bestScore = Infinity;
    for (let x = lo; x <= hi; x += 3) {
      if (obstacles.some((rect) => hits(rect, x, top, plot.area.y))) continue;
      const score = Math.abs(x - from.x) + 2 * Math.abs(x - target);
      if (score < bestScore) {
        best = x;
        bestScore = score;
      }
    }
    return best;
  };
  return search(reach.lo, reach.hi) ?? search(plot.frame.x + 6, plot.frame.x + plot.frame.width - 6) ?? plot.frame.x + plot.frame.width - 6;
}

export function arrowRoute(layout: RangeLayout, model: RangeModel, side: Side, cursor: number, tileId: string, extra: readonly Rect[], title: Rect[], drawn: ReadonlySet<string>): Polyline | null {
  const tile = layout.tiles.get(tileId)?.rect;
  if (!tile) return null;
  const plot = layout.plot;
  const bands = model.onSide(side, cursor).map((band) => plot.bands.get(band.id)).filter((box) => box !== undefined);
  const base = baselineOf(plot);
  let start: Point = { x: xOf(plot, cursor), y: base };
  if (bands.length > 0) {
    const left = Math.min(...bands.map((box) => box.bar.x));
    const right = Math.max(...bands.map((box) => box.bar.x + box.bar.width));
    const tallest = Math.max(...bands.map((box) => barHeight(plot, model.bandOf(box.id)?.value ?? 0)));
    start = { x: (left + right) / 2, y: base - tallest / 2 };
  }
  const end: Point = { x: tile.x + tile.width / 2, y: tile.y + tile.height };
  const line = xOf(plot, cursor);
  const reach: Reach = side === "below" ? { lo: plot.area.x + CLEAR, hi: line - SPOT } : { lo: line + SPOT, hi: plot.area.x + plot.area.width - CLEAR };
  const lane = corridor(layout, tile, start, reach, extra, title, drawn);
  const entry: Point = { x: lane, y: plot.area.y - SPOT / 2 };
  const exit: Point = { x: lane, y: end.y + SPOT };
  const rise = start.y - entry.y;
  const lower: Cubic = [start, { x: start.x, y: start.y - rise / 3 }, { x: lane, y: entry.y + rise / 3 }, entry];
  const upper: Cubic = [exit, { x: lane, y: exit.y - SPOT / 2 }, { x: end.x, y: end.y + SPOT / 2 }, end];
  const points: Point[] = [...sampleCubics([lower], 24), entry, exit, ...sampleCubics([upper], 12)];
  return new Polyline(points);
}
