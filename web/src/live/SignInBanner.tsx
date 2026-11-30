import { useSyncExternalStore } from "react";
import { NO_SIGN_IN, signInNotice } from "../../../src/live-stage/signin.js";
import { keepFocus } from "../player/focus";
import { useLiveEngine } from "./LiveProvider";
import "./signin.css";

function noSubscription(): () => void {
  return () => {};
}

export function SignInBanner() {
  const engine = useLiveEngine();
  const state = useSyncExternalStore(engine?.subscribeSignIn ?? noSubscription, engine?.getSignIn ?? (() => NO_SIGN_IN));
  const notice = engine ? signInNotice(state) : null;
  if (!engine || !notice) return null;
  return (
    <div className="live-banner live-signin" data-testid="sign-in" data-phase={state.phase} data-live-control role="status">
      {notice.busy && <span className="spinner" aria-hidden="true" />}
      <span className="live-signin-text" data-testid="sign-in-text">
        {notice.text}
      </span>
      <span className="live-ended-actions">
        {notice.dismissable && (
          <button type="button" className="live-retry" data-testid="sign-in-hide" onMouseDown={keepFocus} onClick={() => engine.hideSignIn()}>
            Not now
          </button>
        )}
        {notice.action !== null && (
          <button type="button" className="live-back" data-testid={notice.action === "done" ? "sign-in-done" : "sign-in-open"} onMouseDown={keepFocus} onClick={() => (notice.action === "done" ? engine.confirmSignedIn() : engine.signIn())}>
            {notice.label}
          </button>
        )}
      </span>
    </div>
  );
}
