import { useMemo } from "react";
import { refOfRoute, type Route } from "../data/address";
import { DEFAULT_SCENE, sceneById, type Section } from "../data/scenes";
import { Player } from "../player/Player";
import { useView } from "../state/view";
import { SceneList } from "./SceneList";

export function sectionOfRoute(route: Route): Section {
  return sceneById(route.path)?.section ?? "templates";
}

export function ScenePage({ route }: { route: Route }) {
  const view = useView();
  const id = route.path === "" ? DEFAULT_SCENE : route.path;
  const entry = sceneById(id);
  const start = useMemo(() => refOfRoute(route), [route]);
  const section = entry?.section ?? "templates";
  return (
    <div className="app-body" data-list={view.list || undefined}>
      {view.list && <SceneList section={section} current={id} />}
      {entry ? (
        <Player key={entry.id} entry={entry} start={start} />
      ) : (
        <div className="scene-page">
          <section className="scene-main">
            <p className="notice">
              There is no scene with the address <code>{id}</code>. Pick one from the list.
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
