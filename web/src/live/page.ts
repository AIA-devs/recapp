import { STATIC_BASE, STATIC_PRODUCT } from "../static/mode";

export function hasLivePage(recap: { snapshots: readonly unknown[]; signIn?: unknown } | null): boolean {
  return (STATIC_BASE === null || STATIC_PRODUCT !== null) && recap !== null && (recap.snapshots.length > 0 || (STATIC_BASE === null && Boolean(recap.signIn)));
}
