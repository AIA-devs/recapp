import type { Frame, Surface } from "../../../src/player/frame.js";

export function visualName(frame: Pick<Frame, "scene">): string {
  return frame.scene?.scene.visual.template === "table" ? "Table" : "Diagram";
}

export function SurfaceSwitch({ shown, visual, onChoose }: { shown: Surface; visual: string; onChoose: (surface: Surface) => void }) {
  const option = (surface: Surface, label: string) => (
    <button
      type="button"
      className="surface-option"
      data-testid={`surface-${surface}`}
      aria-pressed={shown === surface}
      title={surface === "page" ? "Show the page" : `Show the ${visual.toLowerCase()}`}
      onClick={() => onChoose(surface)}
    >
      {label}
    </button>
  );
  return (
    <div className="surface-switch" role="group" aria-label="What the stage shows" data-testid="surface-switch" data-shown={shown}>
      <span className="surface-thumb" aria-hidden="true" />
      {option("page", "Page")}
      {option("visual", visual)}
    </div>
  );
}
