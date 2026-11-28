import { useEffect, useRef, useState } from "react";
import { loadLibrary, type LibraryPlace, type LibrarySelection, type MountedVisual, type Scheme, type Visual, type VisualsLibrary } from "./library";

type DrawState = "loading" | "drawn" | "failed";

export type Skin = "product" | "library";

export interface VisualSource {
  visual: Visual | null;
  input: unknown;
  embed: "mount" | "createViz";
}

function guarded(action: () => void): boolean {
  try {
    action();
    return true;
  } catch {
    return false;
  }
}

function draw(library: VisualsLibrary, element: HTMLElement, source: VisualSource, theme: Scheme, onSelect: (element: LibrarySelection) => void): MountedVisual {
  if (source.embed === "mount" && source.visual) return library.mount(element, source.visual, { theme, fullLength: true, onSelect });
  const viz = library.createViz(element, source.input, { theme, step: -1 });
  return {
    viz,
    goTo: (step, options) => void viz.setStep(step, options),
    destroy: () => viz.destroy(),
  };
}

function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function VisualView({
  source,
  scheme,
  skin,
  onMounted,
  onSelect,
  onInteract,
  onPlace,
}: {
  source: VisualSource;
  scheme: Scheme;
  skin: Skin;
  onMounted: (mounted: MountedVisual | null) => void;
  onSelect?: (element: LibrarySelection | null) => void;
  onInteract?: () => void;
  onPlace?: (place: LibraryPlace | null) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mounted = useRef<MountedVisual | null>(null);
  const schemeRef = useRef(scheme);
  schemeRef.current = scheme;
  const onMountedRef = useRef(onMounted);
  onMountedRef.current = onMounted;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onInteractRef = useRef(onInteract);
  onInteractRef.current = onInteract;
  const onPlaceRef = useRef(onPlace);
  onPlaceRef.current = onPlace;
  const [state, setState] = useState<DrawState>("loading");
  const [reason, setReason] = useState("");
  const [step, setStep] = useState(-1);

  useEffect(() => {
    let current = true;
    const stops: (() => void)[] = [];
    const element = container.current;
    setState("loading");
    loadLibrary().then(
      (library) => {
        if (!current || !element) return;
        try {
          const created = draw(library, element, source, schemeRef.current, (selected) => onSelectRef.current?.(selected));
          mounted.current = created;
          stops.push(
            created.viz.on("select", (payload) => {
              if (payload === null) onSelectRef.current?.(null);
            }),
            created.viz.on("interact", () => onInteractRef.current?.()),
            created.viz.on("place", (place) => onPlaceRef.current?.(place)),
            created.viz.on("step", () => setStep(created.viz.step)),
            created.viz.on("error", (error) => setReason(reasonOf(error))),
          );
          setStep(-1);
          setReason("");
          setState("drawn");
          onMountedRef.current(created);
          onPlaceRef.current?.(created.viz.getPlace());
        } catch (error) {
          setReason(reasonOf(error));
          setState("failed");
        }
      },
      (error: unknown) => {
        if (!current) return;
        setReason(reasonOf(error));
        setState("failed");
      },
    );
    return () => {
      current = false;
      for (const stop of stops) guarded(stop);
      const drawn = mounted.current;
      mounted.current = null;
      onMountedRef.current(null);
      onPlaceRef.current?.(null);
      if (drawn) guarded(() => drawn.destroy());
    };
  }, [source]);

  useEffect(() => {
    const drawn = mounted.current;
    if (drawn && !guarded(() => drawn.viz.setTheme(scheme))) setState("failed");
  }, [scheme, state]);

  return (
    <figure className="visual" data-testid="visual" data-state={state} data-step={step} data-skin={skin} data-template={source.visual?.template ?? "deck"}>
      <div className="visual-canvas" ref={container} />
      {state === "failed" && <p className="visual-note">The visual could not be drawn. {reason}</p>}
    </figure>
  );
}
