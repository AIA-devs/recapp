import type { Box } from "../../presentation.js";

export interface ScrollArea {
  x: number;
  y: number;
  width: number;
  height: number;
  left: number;
  top: number;
  minLeft: number;
  maxLeft: number;
  minTop: number;
  maxTop: number;
}

export interface ScrollView {
  target: Box;
  areas: ScrollArea[];
}

export interface ScrollMove {
  area: number;
  left: number;
  top: number;
  ms: number;
  pauseMs: number;
}

export interface ScrollPace {
  band: number;
  stride: number;
  most: number;
  moveMs: number;
  msPerPx: number;
  longestMs: number;
  pauseMs: number;
}

export const SCROLL_PACE: ScrollPace = Object.freeze({ band: 0.6, stride: 0.7, most: 6, moveMs: 180, msPerPx: 0.3, longestMs: 420, pauseMs: 180 });

export function scrollMoves(view: ScrollView, pace: ScrollPace, smooth: boolean): ScrollMove[] {
  const goal = (start: number, size: number, from: number, length: number, at: number, min: number, max: number): number => {
    const edge = (length * (1 - pace.band)) / 2;
    if (start >= from + edge - 0.5 && start + size <= from + length - edge + 0.5) return at;
    const wanted = Math.round(at + start + size / 2 - (from + length / 2));
    const to = Math.min(Math.max(wanted, min), max);
    return Math.abs(to - at) < 1 ? at : to;
  };
  if (view.target.width <= 0 && view.target.height <= 0) return [];
  const target = { ...view.target };
  const planned: { index: number; area: ScrollArea; left: number; top: number }[] = [];
  view.areas.forEach((area, index) => {
    const left = goal(target.x, target.width, area.x, area.width, area.left, area.minLeft, area.maxLeft);
    const top = goal(target.y, target.height, area.y, area.height, area.top, area.minTop, area.maxTop);
    target.x -= left - area.left;
    target.y -= top - area.top;
    if (left !== area.left || top !== area.top) planned.push({ index, area, left, top });
  });
  const counts = planned.reverse().map(({ area, left, top }) => {
    const wide = Math.ceil(Math.abs(left - area.left) / Math.max(1, area.width * pace.stride));
    const tall = Math.ceil(Math.abs(top - area.top) / Math.max(1, area.height * pace.stride));
    return smooth ? Math.max(1, wide, tall) : 1;
  });
  while (counts.reduce((sum, count) => sum + count, 0) > pace.most && counts.some((count) => count > 1)) {
    const most = counts.indexOf(Math.max(...counts));
    counts[most] = (counts[most] ?? 1) - 1;
  }
  const moves: ScrollMove[] = [];
  for (const [order, { index, area, left, top }] of planned.entries()) {
    const count = counts[order] ?? 1;
    const ms = Math.round(Math.min(pace.longestMs, pace.moveMs + (Math.hypot(left - area.left, top - area.top) / count) * pace.msPerPx));
    for (let step = 1; step <= count; step++) {
      moves.push({
        area: index,
        left: step === count ? left : Math.round(area.left + ((left - area.left) * step) / count),
        top: step === count ? top : Math.round(area.top + ((top - area.top) * step) / count),
        ms: smooth ? ms : 0,
        pauseMs: smooth ? pace.pauseMs : 0,
      });
    }
  }
  return moves.map((move, at) => (at === moves.length - 1 ? { ...move, pauseMs: 0 } : move));
}

export interface PageScroll {
  view(): ScrollView;
  move(move: ScrollMove): Promise<void>;
}

export function pageScroll(el: Element): PageScroll {
  const html = document.documentElement;
  const root = document.scrollingElement ?? html;
  const scrolls = /^(auto|scroll|hidden)$/;
  const rootStyle = getComputedStyle(html);
  const bodyOwn = rootStyle.overflowX !== "visible" || rootStyle.overflowY !== "visible";
  const boxes: (Element | null)[] = [];
  let pinned = getComputedStyle(el).position === "fixed";
  for (let box = el.parentElement; box && box !== html && !pinned; box = box.parentElement) {
    const style = getComputedStyle(box);
    if (box !== root && (box !== document.body || bodyOwn) && (scrolls.test(style.overflowX) || scrolls.test(style.overflowY))) boxes.push(box);
    if (style.position === "fixed") pinned = true;
  }
  if (!pinned) boxes.push(null);
  const areaOf = (box: Element | null): ScrollArea => {
    const holder = box ?? root;
    const rtl = getComputedStyle(box ?? html).direction === "rtl";
    const wide = Math.max(0, holder.scrollWidth - holder.clientWidth);
    const tall = Math.max(0, holder.scrollHeight - holder.clientHeight);
    const around = box ? box.getBoundingClientRect() : null;
    return {
      x: around && box ? around.left + box.clientLeft : 0,
      y: around && box ? around.top + box.clientTop : 0,
      width: holder.clientWidth,
      height: holder.clientHeight,
      left: box ? box.scrollLeft : window.scrollX,
      top: box ? box.scrollTop : window.scrollY,
      minLeft: rtl ? -wide : 0,
      maxLeft: rtl ? 0 : wide,
      minTop: 0,
      maxTop: tall,
    };
  };
  const frame = (): Promise<void> =>
    new Promise((resolve) => {
      const timer = setTimeout(resolve, 50);
      requestAnimationFrame(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  return {
    view() {
      const rect = el.getBoundingClientRect();
      return { target: { x: rect.x, y: rect.y, width: rect.width, height: rect.height }, areas: boxes.map(areaOf) };
    },
    async move(move) {
      const box = boxes[move.area];
      if (box === undefined) return;
      const from = box ? { left: box.scrollLeft, top: box.scrollTop } : { left: window.scrollX, top: window.scrollY };
      const started = performance.now();
      for (;;) {
        const done = move.ms > 0 ? Math.min(1, (performance.now() - started) / move.ms) : 1;
        const eased = done < 0.5 ? 2 * done * done : 1 - Math.pow(-2 * done + 2, 2) / 2;
        const to: ScrollToOptions = { left: from.left + (move.left - from.left) * eased, top: from.top + (move.top - from.top) * eased, behavior: "instant" };
        if (box) box.scrollTo(to);
        else window.scrollTo(to);
        if (done >= 1) break;
        await frame();
      }
      if (move.pauseMs > 0) await new Promise((resolve) => setTimeout(resolve, move.pauseMs));
    },
  };
}
