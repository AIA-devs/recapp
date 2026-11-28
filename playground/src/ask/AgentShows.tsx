import { useMemo, useState } from "react";
import type { MountedVisual, Visual, VisualsLibrary } from "../product/library";
import { agentShows, putBack, shownAt } from "./agentShows";

export function AgentShows({ library, visual, mounted, step, onShow }: { library: VisualsLibrary; visual: Visual; mounted: MountedVisual; step: number; onShow: () => void }) {
  const items = useMemo(() => shownAt(library, visual, step), [library, visual, step]);
  const [chosen, setChosen] = useState<string | null>(null);
  const current = items.find((item) => item.id === chosen) ?? items[0] ?? null;
  return (
    <div className="agent-shows" data-testid="agent-shows" aria-label="Stand-in for the product's agent showing an object">
      <span className="ask-stand-in" title="The real agent calls viz.open for a node that can be entered, and viz.select with viz.point for anything else, when the viewer asks about a component. This row only stands in for it.">
        Stand-in for the product's agent
      </span>
      <select className="agent-pick" data-testid="agent-pick" aria-label="Objects visible at this step" value={current?.id ?? ""} onChange={(event) => setChosen(event.target.value)} disabled={items.length === 0}>
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {`${item.enters ? "⤵ " : ""}${item.label} · ${item.id}${item.enters ? " (can be entered)" : ""}`}
          </option>
        ))}
      </select>
      <button
        type="button"
        className="ghost accent"
        data-testid="agent-show"
        disabled={current === null}
        title="Enters a node that can be entered; selects and points at anything else"
        onClick={() => {
          if (!current) return;
          onShow();
          agentShows(mounted.viz, current);
        }}
      >
        Agent shows it
      </button>
      <button type="button" className="ghost" data-testid="agent-back" title="Removes the pointing and the selection and returns to the step's own picture" onClick={() => putBack(mounted.viz)}>
        Put the picture back
      </button>
    </div>
  );
}
