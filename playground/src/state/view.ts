import { useSyncExternalStore } from "react";
import { defaultView, viewFromRecord, type View } from "./viewParams";

const KEY = "recapp-playground-view";

function systemScheme(): "light" | "dark" {
  return typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function stored(): Partial<View> {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return typeof parsed === "object" && parsed !== null ? viewFromRecord(parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

let current: View = { ...defaultView(systemScheme()), ...stored() };
const listeners = new Set<() => void>();

function apply(): void {
  document.documentElement.dataset["scheme"] = current.scheme;
}

export function setView(patch: Partial<View>): void {
  const next = { ...current, ...patch };
  if ((Object.keys(next) as (keyof View)[]).every((key) => next[key] === current[key])) return;
  current = next;
  apply();
  try {
    window.localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    apply();
  }
  for (const listener of [...listeners]) listener();
}

export function getView(): View {
  return current;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useView(): View {
  return useSyncExternalStore(subscribe, getView);
}

apply();
