import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import { fieldKeyAction } from "../../../src/conversation/field.js";
import { keepFocus } from "../player/focus";
import { useShowControls } from "../player/ShowProvider";
import { Icon } from "../Icon";
import type { AskOutcome } from "./ConversationProvider";

const KEYBOARD_SETTLE_MS = 300;

function fit(field: HTMLTextAreaElement): void {
  field.style.height = "auto";
  field.style.height = `${field.scrollHeight + field.offsetHeight - field.clientHeight}px`;
}

function keepInView(field: HTMLTextAreaElement): void {
  field.scrollIntoView({ block: "nearest" });
}

export interface QuestionSubject {
  label: string;
  recapId?: string;
  remove: () => void;
}

export interface QuestionFieldProps {
  send: (text: string) => Promise<AskOutcome>;
  recap?: (text: string) => Promise<AskOutcome>;
  begin?: () => void;
  cancel?: () => void;
  disabledReason: string | null;
  subject?: QuestionSubject | null;
  context: ReactNode;
}

export function QuestionField({ send, recap, begin, cancel, disabledReason, subject = null, context }: QuestionFieldProps) {
  const controls = useShowControls();
  const field = useRef<HTMLTextAreaElement>(null);
  const release = useRef<(() => void) | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hintId = useId();
  const errorId = useId();
  const subjectId = useId();
  const disabled = disabledReason !== null;
  const attached = disabled ? null : subject;
  const described = [attached ? subjectId : null, error ? errorId : null, hintId].filter((id) => id !== null).join(" ");

  useLayoutEffect(() => {
    if (field.current) fit(field.current);
  }, [text]);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const onResize = () => {
      if (field.current && document.activeElement === field.current) keepInView(field.current);
    };
    viewport.addEventListener("resize", onResize);
    return () => viewport.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => () => release.current?.(), []);

  useEffect(() => {
    if (!disabled) setError(null);
  }, [disabled]);

  useEffect(() => {
    const releaseUnlessActive = () => {
      if (document.activeElement === field.current) return;
      release.current?.();
      release.current = null;
    };
    releaseUnlessActive();
    document.addEventListener("focusin", releaseUnlessActive);
    window.addEventListener("blur", releaseUnlessActive);
    return () => {
      document.removeEventListener("focusin", releaseUnlessActive);
      window.removeEventListener("blur", releaseUnlessActive);
    };
  }, [disabled, sending]);

  const deliver = async (to: (text: string) => Promise<AskOutcome>) => {
    const sent = text;
    setSending(true);
    try {
      const outcome = await to(sent);
      if (outcome.ok) {
        setText((current) => (current === sent ? "" : current));
        setError(null);
      } else {
        setError(outcome.error);
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      setSending(false);
    }
  };

  const submit = async () => {
    if (sending || disabled || text.trim() === "") return;
    await deliver(send);
  };

  const startRecap = async () => {
    if (sending || disabled || !recap) return;
    await deliver(recap);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    event.stopPropagation();
    const action = fieldKeyAction({
      key: event.key,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      composing: event.nativeEvent.isComposing || event.keyCode === 229,
    });
    if (action !== "send") return;
    event.preventDefault();
    void submit();
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submit();
  };

  const onFocus = () => {
    release.current?.();
    release.current = controls?.suspendKeys() ?? null;
    setTimeout(() => {
      if (field.current && document.activeElement === field.current) keepInView(field.current);
    }, KEYBOARD_SETTLE_MS);
  };

  const onBlur = () => {
    release.current?.();
    release.current = null;
  };

  return (
    <form className="ask-form" data-testid="ask-form" onSubmit={onSubmit} aria-busy={sending}>
      {attached && (
        <div className="ask-subject-row">
          <div className="chip ask-subject" data-tone="accent" data-testid="ask-subject">
            <span className="ask-subject-text" id={subjectId} title={`About: ${attached.label}`}>
              About: {attached.label}
            </span>
            <button
              type="button"
              className="ask-subject-remove"
              data-testid="ask-subject-remove"
              aria-label={`Do not ask about ${attached.label}`}
              title="Do not ask about it"
              onMouseDown={keepFocus}
              onClick={(event) => {
                const focused = document.activeElement === event.currentTarget;
                attached.remove();
                if (focused) field.current?.focus();
              }}
            >
              <Icon name="close" />
            </button>
          </div>
          {recap && (
            attached.recapId && text.trim() === "" ? (
              <a className="control ask-recap" href={`/r/${encodeURIComponent(attached.recapId)}`} data-testid="ask-open-recap">
                Open recap
              </a>
            ) : (
              <button type="button" className="control ask-recap" data-testid="ask-recap" title={`Make a recap of ${attached.label}${text.trim() === "" ? "" : ", answering what you typed"}`} disabled={sending || disabled} onMouseDown={keepFocus} onClick={() => void startRecap()}>
                Recap this
              </button>
            )
          )}
        </div>
      )}
      <div className="ask-field-row">
        <textarea
          ref={field}
          className="ask-field"
          data-testid="ask-field"
          rows={1}
          value={text}
          disabled={disabled}
          placeholder="Ask about this moment"
          aria-label="Your question"
          aria-describedby={described}
          aria-invalid={error !== null || undefined}
          enterKeyHint="send"
          onChange={(event) => {
            const next = event.target.value;
            if (text.trim() === "" && next.trim() !== "") begin?.();
            if (text.trim() !== "" && next.trim() === "") cancel?.();
            setText(next);
            if (error) setError(null);
          }}
          onKeyDown={onKeyDown}
          onFocus={onFocus}
          onBlur={onBlur}
        />
        <button type="submit" className="control ask-send" data-testid="ask-send" aria-label="Send the question" title="Send (Enter)" disabled={disabled || sending || text.trim() === ""} onMouseDown={keepFocus}>
          <Icon name="send" />
        </button>
      </div>
      {error !== null && (
        <p className="ask-error" id={errorId} role="alert" data-testid="ask-error">
          {error}
        </p>
      )}
      <div className="ask-hint ask-hint-row">
        <span id={hintId} className="ask-context">
          {disabled ? disabledReason : sending ? "Sending…" : context}
        </span>
        {!attached && recap && !disabled && (
          <button type="button" className="control ask-recap" data-testid="ask-recap-moment" disabled={sending} title="Make a visual recap from this moment" onMouseDown={keepFocus} onClick={() => void startRecap()}>
            Recap this
          </button>
        )}
      </div>
    </form>
  );
}
