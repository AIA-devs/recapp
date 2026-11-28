import { useEffect, useState } from "react";
import { loadLibrary, type VisualsLibrary } from "../product/library";

export type LibraryState = { status: "loading" } | { status: "ready"; library: VisualsLibrary } | { status: "failed"; reason: string };

let known: LibraryState = { status: "loading" };

export function useLibrary(): LibraryState {
  const [state, setState] = useState<LibraryState>(known);
  useEffect(() => {
    if (known.status === "ready") return;
    let current = true;
    loadLibrary().then(
      (library) => {
        known = { status: "ready", library };
        if (current) setState(known);
      },
      (error: unknown) => {
        const failed: LibraryState = { status: "failed", reason: error instanceof Error ? error.message : String(error) };
        if (current) setState(failed);
      },
    );
    return () => {
      current = false;
    };
  }, []);
  return state;
}
