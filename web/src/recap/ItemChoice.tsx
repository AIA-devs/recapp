import { useState } from "react";
import type { RecapView } from "../../../src/recap.js";
import { Chip } from "../Chip";
import { clock, ITEM_STATUS } from "../format";

async function sendChoice(id: string, ticked: number[], done: boolean): Promise<string | null> {
  try {
    const response = await fetch(`/api/recaps/${encodeURIComponent(id)}/choice`, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ticked, done }),
    });
    if (response.ok) return null;
    const body = (await response.json().catch(() => ({}))) as { error?: unknown };
    return typeof body.error === "string" ? body.error : "RECAPP did not take the choice";
  } catch {
    return "RECAPP did not answer. The show is written from what was ticked last.";
  }
}

export function waitsForChoice(recap: RecapView): boolean {
  return recap.status === "preparing" && recap.brief !== null && recap.choice !== null && recap.choice !== undefined && !recap.choice.done;
}

export function ItemChoice({ recap, now }: { recap: RecapView; now: number }) {
  const [ticked, setTicked] = useState(() => new Set(recap.choice?.ticked ?? []));
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const choice = recap.choice;
  const items = recap.brief?.items ?? [];
  if (!choice) return null;
  const earlier = new Set(choice.earlier);
  const whole = items.every((_, index) => ticked.has(index));

  function update(next: Set<number>): void {
    setTicked(next);
    void sendChoice(recap.id, [...next], false).then(setError);
  }

  function toggle(index: number, on: boolean): void {
    const next = new Set(ticked);
    if (on) next.add(index);
    else next.delete(index);
    update(next);
  }

  async function submit(): Promise<void> {
    setSending(true);
    const problem = await sendChoice(recap.id, [...ticked], true);
    setError(problem);
    if (problem) setSending(false);
  }

  return (
    <form
      className="prep-choice"
      data-testid="item-choice"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <div className="prep-choice-head">
        <h3 className="prep-choice-title">What should the recap cover?</h3>
        <p className="prep-choice-lead">
          {earlier.size > 0 ? "What the last recap of this thread already showed is unticked. Tick it to take the whole thread." : "The brief found these items. Untick what to leave out."}
        </p>
      </div>
      <ul className="prep-choice-items">
        {items.map((item, index) => (
          <li key={index}>
            <label className="prep-choice-item" data-testid="item-option" data-earlier={earlier.has(index) || undefined}>
              <input type="checkbox" checked={ticked.has(index)} disabled={sending} onChange={(event) => toggle(index, event.target.checked)} />
              <span className="prep-choice-text">{item.request}</span>
              <span className="prep-choice-chips">
                {earlier.has(index) && <Chip label={{ text: "Recapped before", tone: "idle" }} />}
                <Chip label={ITEM_STATUS[item.status] ?? ITEM_STATUS.not_verified} />
              </span>
            </label>
          </li>
        ))}
      </ul>
      <div className="prep-choice-foot">
        <button type="submit" className="button button-primary" data-testid="item-choice-done" disabled={sending || ticked.size === 0}>
          Write the show
        </button>
        {earlier.size > 0 && (
          <button type="button" className="button" data-testid="item-choice-whole" disabled={sending || whole} onClick={() => update(new Set(items.map((_, index) => index)))}>
            Take the whole thread
          </button>
        )}
        <span className="prep-choice-time" data-testid="item-choice-time">
          {ticked.size === 0 ? "Tick at least one item" : `Goes on by itself in ${clock(Date.parse(choice.until) - now)}`}
        </span>
      </div>
      {error !== null && (
        <p className="prep-choice-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
