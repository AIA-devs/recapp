import { useEffect, useState } from "react";
import type { Diagram } from "../../../src/player/frame.js";
import { drawDiagram, type Drawn } from "./mermaid";
import { useScheme } from "./useScheme";

export function DiagramView({ diagram }: { diagram: Diagram }) {
  const scheme = useScheme();
  const key = `${scheme}\n${diagram.source}`;
  const [result, setResult] = useState<{ key: string; drawn: Drawn } | null>(null);

  useEffect(() => {
    let current = true;
    void drawDiagram(diagram.source, scheme).then((drawn) => {
      if (current) setResult({ key, drawn });
    });
    return () => {
      current = false;
    };
  }, [diagram.source, scheme, key]);

  const drawn = result?.key === key ? result.drawn : null;
  const state = drawn === null ? "drawing" : "svg" in drawn ? "drawn" : "failed";

  return (
    <figure className="diagram" data-testid="diagram" data-state={state}>
      {drawn === null && <p className="diagram-note">Drawing the diagram…</p>}
      {drawn !== null && "svg" in drawn && <div className="diagram-canvas" dangerouslySetInnerHTML={{ __html: drawn.svg }} />}
      {drawn !== null && "error" in drawn && (
        <>
          <p className="diagram-note">The diagram could not be drawn. This is what it says:</p>
          <pre className="diagram-source" data-testid="diagram-source">
            {diagram.source}
          </pre>
        </>
      )}
      {diagram.caption !== "" && <figcaption className="diagram-caption">{diagram.caption}</figcaption>}
    </figure>
  );
}
