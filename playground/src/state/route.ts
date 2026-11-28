import { useSyncExternalStore } from "react";
import { formatHash, parseHash, type Route } from "../data/address";

let cached: { hash: string; route: Route } | null = null;

function snapshot(): Route {
  const hash = window.location.hash;
  if (!cached || cached.hash !== hash) cached = { hash, route: parseHash(hash) };
  return cached.route;
}

const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of [...listeners]) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("hashchange", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("hashchange", listener);
  };
}

export function useRoute(): Route {
  return useSyncExternalStore(subscribe, snapshot);
}

export function navigate(route: Route): void {
  const hash = formatHash(route);
  if (window.location.hash === hash) return;
  window.location.hash = hash;
}

export function replaceQuietly(route: Route): void {
  const hash = formatHash(route);
  if (window.location.hash === hash) return;
  window.history.replaceState(null, "", hash);
  cached = { hash, route: cached?.route ?? route };
}

export function refresh(): void {
  cached = null;
  emit();
}

export function linkTo(route: Route): string {
  return `${window.location.origin}${window.location.pathname}${formatHash(route)}`;
}
