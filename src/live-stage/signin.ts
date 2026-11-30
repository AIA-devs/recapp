import { signInProvider, type SignIn } from "../signin.js";

export type SignInPhase = "idle" | "opening" | "waiting" | "recording" | "failed";

export interface SignInNeed extends SignIn {
  from: "recording" | "page";
}

export interface SignInState {
  need: SignInNeed | null;
  phase: SignInPhase;
  address: string | null;
  own: boolean;
  error: string | null;
  hidden: boolean;
}

export const NO_SIGN_IN: SignInState = Object.freeze({ need: null, phase: "idle", address: null, own: true, error: null, hidden: false });

export interface SignInNotice {
  text: string;
  action: "sign-in" | "done" | null;
  label: string | null;
  busy: boolean;
  dismissable: boolean;
}

export function needFromRecording(signIn: SignIn | null | undefined): SignInNeed | null {
  return signIn ? { provider: signIn.provider, page: signIn.page, from: "recording" } : null;
}

export function needFromPage(url: string): SignInNeed | null {
  const provider = signInProvider(url);
  return provider === null ? null : { provider, page: null, from: "page" };
}

export function signedInSince(before: string | null, now: { at: string } | null | undefined): boolean {
  return now !== null && now !== undefined && now.at !== before;
}

export function signInAddress(origin: string, place: string | null, mark: string): string {
  const to = new URL(place && place.startsWith("/") ? place : "/", origin);
  to.searchParams.set(mark, "1");
  return to.href;
}

export function signInNotice(state: SignInState): SignInNotice | null {
  const { need, phase } = state;
  if (phase === "opening") return { text: "Opening the product in a window of its own for the sign-in.", action: null, label: null, busy: true, dismissable: false };
  if (phase === "waiting") {
    const elsewhere = state.own || state.address === null ? "" : ` The product is at ${state.address} there, so the identity provider has to accept that address.`;
    return { text: `Sign in in the window that opened. This page goes on by itself when you are back in the product.${elsewhere}`, action: "done", label: "I have signed in", busy: false, dismissable: false };
  }
  if (phase === "recording") return { text: "Signed in. RECAPP records the show again, signed in.", action: null, label: null, busy: true, dismissable: false };
  if (phase === "failed") return { text: state.error ?? "The sign-in did not work.", action: "sign-in", label: "Sign in", busy: false, dismissable: true };
  if (need === null || state.hidden) return null;
  const at = need.provider ? ` at ${need.provider}` : "";
  const text =
    need.from === "recording"
      ? `The product asks for a sign-in${at}, so the show was recorded without the pages behind it. Sign in once, and RECAPP records the show again, signed in.`
      : `The product went to ${need.provider ?? "another address"} to sign you in, and that page cannot be shown inside the recap. Sign in in a window of its own, and the live app goes on signed in.`;
  return { text, action: "sign-in", label: "Sign in", busy: false, dismissable: true };
}
