import "./stage-notes.css";

export function StageTag({ text }: { text: string }) {
  return (
    <div className="stage-tag" data-testid="stage-tag" aria-hidden="true">
      <span className="stage-tag-dot" />
      {text}
    </div>
  );
}

const ASK_TYPING_SHARE = 0.55;

export function AskedBubble({ text, share }: { text: string; share: number }) {
  const shown = text.slice(0, Math.ceil(text.length * Math.min(1, share / ASK_TYPING_SHARE)));
  return (
    <div className="asked" data-testid="asked">
      <span className="asked-who">You</span>
      <span className="asked-text">
        {shown}
        {shown.length < text.length && <span className="asked-caret" aria-hidden="true" />}
      </span>
    </div>
  );
}

export function ChangeCard({ text, agent }: { text: string; agent: string }) {
  return (
    <div className="change-note" data-testid="change-note" role="status">
      <span className="change-note-head">
        <span className="stage-tag-dot" aria-hidden="true" />
        Change sent to {agent}
      </span>
      <span className="change-note-text">{text}</span>
    </div>
  );
}
