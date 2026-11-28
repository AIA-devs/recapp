export const SVG_NS = "http://www.w3.org/2000/svg";

const attrCache = new WeakMap<Element, Map<string, string>>();

export function round(value: number): string {
  return (Math.round(value * 100) / 100).toString();
}

export function setAttr(el: Element, name: string, value: string | number | null): void {
  let cache = attrCache.get(el);
  if (!cache) {
    cache = new Map();
    attrCache.set(el, cache);
  }
  const text = value === null ? null : typeof value === "number" ? round(value) : value;
  const previous = cache.get(name);
  if (text === null) {
    if (previous === undefined) return;
    cache.delete(name);
    el.removeAttribute(name);
    return;
  }
  if (previous === text) return;
  cache.set(name, text);
  el.setAttribute(name, text);
}

export function setOpacity(el: Element, value: number): void {
  const v = value >= 0.999 ? 1 : value <= 0.001 ? 0 : value;
  setAttr(el, "opacity", v === 1 ? null : v);
  setAttr(el, "visibility", v === 0 ? "hidden" : null);
}

export function setText(el: Element, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

export function make<K extends keyof SVGElementTagNameMap>(doc: Document, tag: K, attrs: Record<string, string | number> = {}, parent?: Element): SVGElementTagNameMap[K] {
  const el = doc.createElementNS(SVG_NS, tag) as SVGElementTagNameMap[K];
  for (const [key, value] of Object.entries(attrs)) setAttr(el, key, value);
  if (parent) parent.appendChild(el);
  return el;
}

export function translate(x: number, y: number, scale = 1): string {
  const base = `translate(${round(x)} ${round(y)})`;
  return Math.abs(scale - 1) < 1e-6 ? base : `${base} scale(${(Math.round(scale * 100000) / 100000).toString()})`;
}
