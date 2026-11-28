import { useState } from "react";
import { messageFor, type Question } from "./question";

export function AskBox({ question, onClose }: { question: Question; onClose: () => void }) {
  const [draft, setDraft] = useState("");
  const [sent, setSent] = useState<string | null>(null);
  return (
    <div className="ask" data-testid="ask" role="dialog" aria-label="The agent asks about the selected object">
      <div className="ask-head">
        <span className="ask-stand-in" title="The real agent stops talking and asks this by voice. This box only shows what the product would do.">
          Stand-in for the product's agent · show paused
        </span>
        <label className="ask-prompt" htmlFor="ask-field" title={question.prompt}>
          {question.prompt}
        </label>
      </div>
      <input
        id="ask-field"
        className="ask-field"
        data-testid="ask-field"
        autoFocus
        value={draft}
        placeholder="Type a question and press Enter"
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            onClose();
          } else if (event.key === "Enter" && draft.trim() !== "") {
            event.preventDefault();
            setSent(messageFor(question, draft));
          }
        }}
      />
      <button type="button" className="ghost" onClick={onClose} title="Close (Escape)">
        Close
      </button>
      {sent !== null && (
        <div className="ask-sent" data-testid="ask-sent">
          <p className="ask-sent-title">What the product would send to the agent: the question, then the text of the selection</p>
          <pre>{sent}</pre>
        </div>
      )}
    </div>
  );
}
