export interface Span {
  top: number;
  height: number;
}

export interface View {
  scroll: number;
  height: number;
  page: number;
}

export interface Scrolls {
  toTarget: number;
  toResult: number;
}

export const SCROLL_MIN_MS = 700;
export const SCROLL_MAX_MS = 1400;
export const SCROLL_BASE_MS = 400;
export const SCROLL_MS_PER_PX = 1;
export const RESULT_PAUSE_MS = 300;

export function scrollMs(distance: number): number {
  const way = Math.abs(distance);
  if (way < 1) return 0;
  return Math.round(Math.min(SCROLL_MAX_MS, Math.max(SCROLL_MIN_MS, SCROLL_BASE_MS + way * SCROLL_MS_PER_PX)));
}

export function aimScroll(target: Span, view: View): number {
  const margin = view.height * 0.15;
  const last = Math.max(0, view.page - view.height);
  const top = target.top - view.scroll;
  if (top >= margin && top + target.height <= view.height - margin) return Math.min(last, Math.max(0, view.scroll));
  const centred = Math.round(Math.min(last, Math.max(0, target.top + target.height / 2 - view.height / 2)));
  return Math.abs(centred - view.scroll) < 24 ? Math.min(last, Math.max(0, view.scroll)) : centred;
}

export function resultScroll(result: Span | null, view: View): number {
  const last = Math.max(0, view.page - view.height);
  const now = Math.min(last, Math.max(0, view.scroll));
  if (!result || result.height <= 0) return now;
  const margin = Math.min(40, view.height * 0.05);
  const top = result.top - margin;
  const bottom = result.top + result.height + margin;
  let wanted = now;
  if (bottom - top > view.height) wanted = top;
  else if (top < now) wanted = top;
  else if (bottom > now + view.height) wanted = bottom - view.height;
  const scroll = Math.round(Math.min(last, Math.max(0, wanted)));
  return Math.abs(scroll - now) < 24 ? now : scroll;
}

export function eased(from: number, to: number, share: number): number {
  const value = Math.min(1, Math.max(0, share));
  const curve = value < 0.5 ? 2 * value * value : 1 - Math.pow(-2 * value + 2, 2) / 2;
  return from + (to - from) * curve;
}

export function watchChanges(): void {
  const holder = window as unknown as { __recappChanges?: { seen: Set<Node>; observer: MutationObserver } };
  holder.__recappChanges?.observer.disconnect();
  const seen = new Set<Node>();
  const markup = (nodes: NodeList) =>
    Array.from(nodes)
      .map((node) => (node.nodeType === 1 ? (node as Element).outerHTML : (node.textContent ?? "")))
      .join("");
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "childList") {
        if (markup(record.addedNodes) === markup(record.removedNodes)) continue;
        record.addedNodes.forEach((node) => seen.add(node));
        if (record.addedNodes.length === 0) seen.add(record.target);
      } else if (record.type === "attributes") {
        if (record.target.nodeType === 1 && (record.target as Element).getAttribute(record.attributeName ?? "") === record.oldValue) continue;
        seen.add(record.target);
      } else if (record.target.textContent !== record.oldValue) seen.add(record.target);
    }
  });
  observer.observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeOldValue: true, characterData: true, characterDataOldValue: true });
  holder.__recappChanges = { seen, observer };
}

export function changedSpan(near: { top: number; height: number } | null): { top: number; height: number } | null {
  const holder = window as unknown as { __recappChanges?: { seen: Set<Node>; observer: MutationObserver } };
  const watch = holder.__recappChanges;
  if (!watch) return null;
  watch.observer.disconnect();
  holder.__recappChanges = undefined;
  const page = Math.max(document.documentElement.scrollHeight, document.body ? document.body.scrollHeight : 0);
  const around = near ?? { top: window.scrollY, height: window.innerHeight };
  const reach = window.innerHeight;
  const spans: { from: number; to: number; gap: number }[] = [];
  watch.seen.forEach((node) => {
    const element = node.nodeType === 1 ? (node as Element) : node.parentElement;
    if (!element || !element.isConnected || element === document.documentElement || element === document.body) return;
    const rect = element.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0 || rect.height >= page * 0.9) return;
    const style = getComputedStyle(element);
    if (style.visibility === "hidden" || style.position === "fixed") return;
    const from = rect.top + window.scrollY;
    const to = rect.bottom + window.scrollY;
    const gap = to < around.top ? around.top - to : from > around.top + around.height ? from - around.top - around.height : 0;
    if (gap <= reach) spans.push({ from, to, gap });
  });
  spans.sort((one, other) => one.gap - other.gap);
  let top = Infinity;
  let bottom = -Infinity;
  for (const span of spans) {
    const wider = { top: Math.min(top, span.from), bottom: Math.max(bottom, span.to) };
    if (top !== Infinity && wider.bottom - wider.top > reach - 80) continue;
    top = wider.top;
    bottom = wider.bottom;
  }
  return top === Infinity ? null : { top, height: bottom - top };
}
