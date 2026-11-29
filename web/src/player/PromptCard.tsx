import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Icon } from "../Icon";
import { useMicSwitch } from "../voice/MicButton";
import { keepFocus } from "./focus";
import "./prompt.css";

export interface PromptNext {
  label: string;
  onPress(): void;
}

export interface PromptFieldProps {
  label: string;
  placeholder: string;
  value: string;
  testId?: string;
  mic?: boolean;
  onChange(value: string): void;
  onSend(): void;
  onHold?(held: boolean): void;
  onProblem?(problem: string | null): void;
}

export function PromptField({ label, placeholder, value, testId = "prompt", mic: withMic = true, onChange, onSend, onHold, onProblem }: PromptFieldProps) {
  const found = useMicSwitch();
  const mic = withMic ? found : null;
  const input = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const [spoken, setSpoken] = useState(false);
  const [pressed, setPressed] = useState(false);
  const listening = spoken && mic?.on === true;
  const held = focused || value.trim() !== "" || listening;
  const hold = useRef(onHold);
  hold.current = onHold;
  const told = useRef(false);
  const trouble = pressed ? (mic?.problem ?? null) : null;
  const tell = useRef(onProblem);
  tell.current = onProblem;

  useEffect(() => {
    if (held === told.current) return;
    told.current = held;
    hold.current?.(held);
  }, [held]);

  useEffect(() => {
    tell.current?.(trouble);
  }, [trouble]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    event.stopPropagation();
    if (value.trim() === "") return input.current?.focus();
    onSend();
  };
  const onMic = () => {
    if (!mic) return;
    setPressed(true);
    setSpoken(!mic.on);
    mic.press();
  };

  return (
    <form className="prompt-field" data-held={held || undefined} onSubmit={onSubmit} onClick={(event) => event.stopPropagation()}>
      <input
        ref={input}
        className="prompt-input"
        data-testid={`${testId}-input`}
        value={value}
        placeholder={placeholder}
        aria-label={label}
        enterKeyHint="send"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(event) => onChange(event.target.value)}
      />
      {mic && (
        <button type="button" className="prompt-mic" data-testid={`${testId}-mic`} data-on={mic.on || undefined} aria-label={mic.label} title={mic.label} aria-pressed={mic.on} disabled={!mic.ready} onMouseDown={keepFocus} onClick={onMic}>
          <Icon name="mic" />
        </button>
      )}
      <button type="submit" className="prompt-send" data-testid={`${testId}-send`} aria-label="Send" title="Send" onMouseDown={keepFocus}>
        <Icon name="arrow-up" />
      </button>
    </form>
  );
}

export function PromptFoot({ note = null, problem = null, next = null, testId = "prompt" }: { note?: ReactNode; problem?: string | null; next?: PromptNext | null; testId?: string }) {
  if (!note && !problem && !next) return null;
  return (
    <div className="prompt-foot">
      {problem ? (
        <span className="prompt-problem" role="alert">
          {problem}
        </span>
      ) : (
        note && <span className="prompt-note">{note}</span>
      )}
      {next && (
        <button type="button" className="prompt-next" data-testid={`${testId}-next`} data-prompt-next onMouseDown={keepFocus} onClick={next.onPress}>
          {next.label}
          <Icon name="chevron-right" />
        </button>
      )}
    </div>
  );
}

export interface PromptCardProps extends Omit<PromptFieldProps, "onProblem"> {
  problem?: string | null;
  note?: ReactNode;
  next?: PromptNext | null;
  children?: ReactNode;
}

export function PromptCard({ problem = null, note = null, next = null, testId = "prompt", children, ...field }: PromptCardProps) {
  const [trouble, setTrouble] = useState<string | null>(null);
  return (
    <div className="prompt-card" data-testid={`${testId}-prompt`}>
      <PromptField {...field} testId={testId} onProblem={setTrouble} />
      {children}
      <PromptFoot note={note} problem={problem ?? trouble} next={next} testId={testId} />
    </div>
  );
}

export function PromptHint({ hint, note = null, next = null, testId = "prompt", children }: { hint: ReactNode; note?: ReactNode; next?: PromptNext | null; testId?: string; children?: ReactNode }) {
  return (
    <div className="prompt-card" data-plain data-testid={`${testId}-prompt`}>
      <p className="prompt-hint" data-testid={`${testId}-hint`}>
        {hint}
      </p>
      {children}
      <PromptFoot note={note} next={next} testId={testId} />
    </div>
  );
}
