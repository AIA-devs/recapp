interface Probe {
  tagName?: unknown;
  isContentEditable?: unknown;
  closest?: unknown;
}

export function typing(target: unknown): boolean {
  const probe = target as Probe | null;
  if (!probe || typeof probe.tagName !== "string") return false;
  if (probe.isContentEditable) return true;
  const tag = probe.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

export function pressable(target: unknown): boolean {
  const probe = target as Probe | null;
  if (!probe || typeof probe.closest !== "function") return false;
  return (probe.closest as (selector: string) => unknown).call(probe, "a[href], button") !== null;
}

export function focusQuietly(target: HTMLElement): void {
  try {
    target.focus({ preventScroll: true });
  } catch {}
}
