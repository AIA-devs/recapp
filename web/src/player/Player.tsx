import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { railFits } from "../../../src/layout/rail.js";
import { Rail } from "../panel/Rail";
import { diagramOf, otherLayout, sceneOfPoint, shownLayout, type StageChoice } from "../../../src/player/frame.js";
import { marksOf, playablePoints } from "../../../src/player/timeline.js";
import { useLive } from "../live/LiveProvider";
import { LiveStage } from "../live/LiveStage";
import { BRIDGE_TITLE } from "../../../src/voice/bridge.js";
import { conversationCaption } from "../../../src/voice/view.js";
import { useQuestions } from "../ask/ConversationProvider";
import { MicButton, PanelToggle } from "../voice/MicButton";
import { useSaidWords, useVoice } from "../voice/VoiceProvider";
import { Captions, type CaptionLine } from "./Captions";
import { Controls } from "./Controls";
import { DiagramView } from "./Diagram";
import { loadLibrary } from "./library";
import { drawDiagram } from "./mermaid";
import { BackToShowButton, useReturnToShow } from "./ReturnToShow";
import { useMoment, useShowControls } from "./ShowProvider";
import { Stage, StageSwitch } from "./Stage";
import { Timeline, type Chapter } from "./Timeline";
import { useScheme } from "./useScheme";
import { VisualBoundary, VisualView } from "./Visual";

function useRail(ratio: number | null): [RefObject<HTMLDivElement | null>, boolean] {
  const top = useRef<HTMLDivElement>(null);
  const [rail, setRail] = useState(false);
  useEffect(() => {
    const element = top.current;
    if (!element || ratio === null || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const style = getComputedStyle(element);
      const address = Number.parseFloat(style.getPropertyValue("--size-address")) || 0;
      const gap = Number.parseFloat(style.columnGap) || 0;
      setRail(railFits({ width: element.clientWidth, height: element.clientHeight, ratio, address, gap }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [ratio]);
  return [top, rail];
}

export function Player() {
  const controls = useShowControls();
  const moment = useMoment();
  const scheme = useScheme();
  const live = useLive();
  const back = useReturnToShow();
  const voice = useVoice();
  const questions = useQuestions();
  const said = useSaidWords();
  const show = controls?.show;
  const [chosen, setChosen] = useState<StageChoice | null>(null);
  const [top, rail] = useRail(show ? show.timeline.viewport.width / show.timeline.viewport.height : null);

  const chapters = useMemo<Chapter[]>(
    () => (show ? playablePoints(show.timeline).map((pointIndex, index) => ({ pointIndex, number: index + 1, title: show.points[pointIndex]?.title ?? "" })) : []),
    [show],
  );
  const marks = useMemo(() => (show ? marksOf(show.timeline, show.points) : null), [show]);
  const lines = useMemo<CaptionLine[]>(() => show?.cues.map((cue) => ({ text: cue.text, acting: cue.acting, words: cue.words?.map((word) => word.text) })) ?? [], [show]);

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
  const asked = voice?.state.questionId ? (questions.find((question) => question.id === voice.state.questionId) ?? null) : null;
  const ownLine = voice?.bridgeView.line ?? voice?.guideView.line ?? null;
  const caption = ownLine ? { kind: "answer" as const, text: ownLine.text } : voice ? conversationCaption({ state: voice.state, saying: voice.saying, noted: voice.noted, question: asked }) : null;
  const spoken = caption && caption.kind === "answer" && said !== null && caption.text === said.text ? { ...caption, words: said.words, spokenWords: said.spoken } : caption;
  const veil = voice?.bridgeView ?? null;
  const pageInUse = live?.view === "going" || live?.view === "live";
  const layout = shownLayout(frame.layout, { pageInUse, chosen, time: state.time, playing: state.status === "playing" });
  const choose = () => {
    player.pause();
    setChosen({ layout: otherLayout(layout), at: player.getState().time });
  };

  return (
    <section className="player" data-testid="player" data-status={state.status} data-time={Math.round(state.time)} data-point={frame.pointIndex} aria-label="Show">
      <div className="player-top" data-rail={rail || undefined} ref={top}>
        <Stage
          layout={layout}
          mixed={frame.mixed}
          viewport={viewport}
          switcher={frame.mixed && !pageInUse ? <StageSwitch layout={layout} onClick={choose} /> : null}
          veil={
            <div className="stage-veil" data-testid="bridge-veil" data-shown={veil?.shown || undefined} aria-hidden={!veil?.shown}>
              <span className="stage-veil-title">{BRIDGE_TITLE}</span>
              <span className="stage-veil-point" data-testid="bridge-point">
                {veil?.title ?? ""}
              </span>
            </div>
          }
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
        {rail && <Rail chapters={chapters} current={frame.pointIndex} player={player} />}
      </div>
      <Captions lines={lines} current={frame.cueIndex} spokenWords={frame.spokenWords} spoken={spoken} />
      <Timeline player={player} time={state.time} marks={marks} chapters={chapters} />
      <Controls
        player={player}
        state={state}
        last={chapters[chapters.length - 1]?.pointIndex === frame.pointIndex}
        images={images}
        recordings={controls.recordings}
        away={live?.view === "going" || live?.view === "live" || back?.at != null}
        lead={<BackToShowButton hidden={live?.view === "going" || live?.view === "live"} />}
        tools={
          rail ? null : (
            <>
              {!voice?.panelOpen && <MicButton />}
              <PanelToggle />
            </>
          )
        }
      />
    </section>
  );
}
