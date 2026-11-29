import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "../Icon";
import { useMicSwitch } from "../voice/MicButton";
import { keepFocus } from "./focus";
import "./prompt.css";

export interface PromptNext {
  label: string;
  onPress(): void;
}

export interface PromptCardProps {
  label: string;
  placeholder: string;
  value: string;
  problem?: string | null;
  next?: PromptNext | null;
  testId?: string;
  onChange(value: string): void;
  onSend(): void;
  onHold?(held: boolean): void;
}

export function PromptCard({ label, placeholder, value, problem = null, next = null, testId = "prompt", onChange, onSend, onHold }: PromptCardProps) {
  const mic = useMicSwitch();
  const input = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);
  const [spoken, setSpoken] = useState(false);
  const [pressed, setPressed] = useState(false);
  const listening = spoken && mic?.on === true;
  const held = focused || value.trim() !== "" || listening;
  const hold = useRef(onHold);
  hold.current = onHold;
  const told = useRef(false);

  useEffect(() => {
    if (held === told.current) return;
    told.current = held;
    hold.current?.(held);
  }, [held]);

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (value.trim() === "") return input.current?.focus();
    onSend();
  };
  const onMic = () => {
    if (!mic) return;
    setPressed(true);
    setSpoken(!mic.on);
    mic.press();
  };
  const trouble = problem ?? (pressed ? (mic?.problem ?? null) : null);

  return (
    <div className="prompt-card" data-testid={`${testId}-prompt`} data-held={held || undefined}>
      <form className="prompt-field" onSubmit={onSubmit}>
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
      {(trouble || next) && (
        <div className="prompt-foot">
          {trouble && (
            <span className="prompt-problem" role="alert">
              {trouble}
            </span>
          )}
          {next && (
            <button type="button" className="prompt-next" data-testid={`${testId}-next`} onMouseDown={keepFocus} onClick={next.onPress}>
              {next.label}
              <Icon name="chevron-right" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
