import { useEffect, useMemo } from "react";
import { diagramOf, sceneOfPoint, shownLayout } from "../../../src/player/frame.js";
import { marksOf, nextPlayablePoint, playablePoints } from "../../../src/player/timeline.js";
import { useLive } from "../live/LiveProvider";
import { LiveStage } from "../live/LiveStage";
import { Captions, type CaptionLine } from "./Captions";
import { Chapters, type Chapter } from "./Chapters";
import { Controls } from "./Controls";
import { DiagramView } from "./Diagram";
import { loadLibrary } from "./library";
import { drawDiagram } from "./mermaid";
import { useMoment, useShowControls } from "./ShowProvider";
import { Stage } from "./Stage";
import { Timeline } from "./Timeline";
import { useScheme } from "./useScheme";
import { VisualBoundary, VisualView } from "./Visual";

export function Player() {
  const controls = useShowControls();
  const moment = useMoment();
  const scheme = useScheme();
  const live = useLive();
  const show = controls?.show;

  const chapters = useMemo<Chapter[]>(
    () => (show ? playablePoints(show.timeline).map((pointIndex, index) => ({ pointIndex, number: index + 1, title: show.points[pointIndex]?.title ?? "" })) : []),
    [show],
  );
  const marks = useMemo(() => (show ? marksOf(show.timeline) : null), [show]);
  const lines = useMemo<CaptionLine[]>(() => show?.cues.map((cue) => ({ text: cue.text, acting: cue.acting })) ?? [], [show]);

  useEffect(() => {
    show?.points.forEach((point, index) => {
      const diagram = diagramOf(point, index);
      if (diagram) void drawDiagram(diagram.source, scheme);
    });
  }, [show, scheme]);

  useEffect(() => {
    if (show?.points.some((point) => sceneOfPoint(point) !== null)) loadLibrary().catch(() => {});
  }, [show]);

  if (!controls || !moment || !marks) return <section className="player" data-testid="player" data-status="loading" aria-label="Show" />;

  const { player, images } = controls;
  const { state, frame } = moment;
  const viewport = controls.show.timeline.viewport;
  const nextIndex = state.status === "waiting" ? nextPlayablePoint(controls.show.timeline, frame.pointIndex) : null;
  const next = nextIndex === null ? null : (chapters.find((chapter) => chapter.pointIndex === nextIndex) ?? null);

  return (
    <section className="player" data-testid="player" data-status={state.status} data-time={Math.round(state.time)} aria-label="Show">
      <Chapters chapters={chapters} current={frame.pointIndex} player={player} />
      <Stage
        layout={shownLayout(frame.layout, live?.view === "going" || live?.view === "live")}
        viewport={viewport}
        screen={<LiveStage frame={frame} viewport={viewport} images={images} />}
        side={
          frame.scene ? (
            <VisualBoundary key={`visual-${frame.scene.pointIndex}`}>
              <VisualView scene={frame.scene} time={state.time} playing={state.status === "playing"} />
            </VisualBoundary>
          ) : frame.diagram ? (
            <DiagramView key={frame.diagram.pointIndex} diagram={frame.diagram} />
          ) : null
        }
      />
      <Captions lines={lines} current={frame.cueIndex} />
      <Timeline player={player} time={state.time} marks={marks} chapters={chapters} />
      <Controls player={player} state={state} next={next} last={chapters[chapters.length - 1]?.pointIndex === frame.pointIndex} images={images} />
    </section>
  );
}
