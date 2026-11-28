import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import type { Timeline as ShowTimeline } from "../../../src/presentation.js";
import type { RecapView } from "../../../src/recap.js";
import { diagramOf, heldSurfaces, sceneOfPoint, shownSurface, stageVisualAt } from "../../../src/player/frame.js";
import { introAt, introOf, NO_INTRO, type IntroView } from "../../../src/player/intro.js";
import { loadingView } from "../../../src/player/loading.js";
import { SurfaceChoice } from "../../../src/player/surface.js";
import { marksOf, playablePoints } from "../../../src/player/timeline.js";
import { BRIDGE_TITLE } from "../../../src/voice/bridge.js";
import { conversationCaption } from "../../../src/voice/view.js";
import { useQuestions } from "../ask/ConversationProvider";
import { projectName } from "../format";
import { useLive } from "../live/LiveProvider";
import { LiveStage } from "../live/LiveStage";
import { VoiceRow } from "../voice/MicButton";
import { useSaidWords, useVoice } from "../voice/VoiceProvider";
import { Captions, type CaptionLine } from "./Captions";
import { Chrome } from "./Chrome";
import { Transport } from "./Controls";
import { DiagramView } from "./Diagram";
import { useEmbedStart, useEndedNotice } from "./embed";
import { EndCard } from "./EndCard";
import { IntroScreen } from "./Intro";
import { loadLibrary } from "./library";
import { drawDiagram } from "./mermaid";
import { BackToShowButton, useReturnToShow } from "./ReturnToShow";
import { useMoment, useShowControls } from "./ShowProvider";
import { Stage } from "./Stage";
import { StageLoading } from "./StageLoading";
import { SurfaceSwitch, visualName } from "./SurfaceSwitch";
import { TOGGLE_EVENT } from "./toggle";
import { SoundControl } from "./SoundControl";
import { Position, Timeline, type Chapter } from "./Timeline";
import { useNarration } from "./useNarration";
import type { Recordings } from "./useRecordings";
import { useScheme } from "./useScheme";
import { VisualBoundary, VisualView } from "./Visual";

function noSubscription(): () => void {
  return () => {};
}

function nothing(): null {
  return null;
}

export function Player({ recap, embed = false }: { recap: RecapView; embed?: boolean }) {
  const controls = useShowControls();
  const moment = useMoment();
  const scheme = useScheme();
  const live = useLive();
  const back = useReturnToShow();
  const voice = useVoice();
  const questions = useQuestions();
  const said = useSaidWords();
  const audioBox = useRef<HTMLDivElement>(null);
  const show = controls?.show;

  const chapters = useMemo<Chapter[]>(
    () => (show ? playablePoints(show.timeline).map((pointIndex, index) => ({ pointIndex, number: index + 1, title: show.points[pointIndex]?.title ?? "" })) : []),
    [show],
  );
  const marks = useMemo(() => (show ? marksOf(show.timeline) : null), [show]);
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

  const choosing = controls?.player ?? null;
  const pointer = controls?.pointer ?? null;
  const [choice, setChoice] = useState<SurfaceChoice | null>(null);
  useEffect(() => {
    if (!choosing) {
      setChoice(null);
      return;
    }
    const created = new SurfaceChoice(choosing, pointer);
    setChoice(created);
    return () => created.destroy();
  }, [choosing, pointer]);
  const chosen = useSyncExternalStore(choice?.subscribe ?? noSubscription, choice?.get ?? nothing);
  const pointing = useSyncExternalStore(pointer?.subscribe ?? noSubscription, pointer?.get ?? nothing);

  const fallbackState = useMemo(() => ({ time: 0, status: "loading" as const }), []);
  const state = moment?.state ?? fallbackState;
  const away = live?.view === "live" || back?.at != null;
  const narration = useNarration(audioBox, controls?.show.timeline ?? EMPTY_TIMELINE, controls?.recordings ?? NO_RECORDINGS, state, away);
  const start = useEmbedStart(embed, controls?.player ?? null, state.status);
  useEndedNotice(embed, state.status);

  const intro = useMemo(() => (show ? introOf(show) : null), [show]);
  const [played, setPlayed] = useState(false);
  useEffect(() => {
    if (state.status === "playing") setPlayed(true);
  }, [state.status]);
  const loading = state.status === "loading";
  const begun = played || state.status === "playing";
  const introView = useMemo<IntroView>(() => {
    if (intro) return introAt(intro, state.time, { loading, started: begun });
    return !controls && recap.presentation?.points[0]?.intro === true ? LOADING_INTRO : NO_INTRO;
  }, [intro, state.time, loading, begun, controls, recap.presentation]);

  const toggleShow = useRef<() => void>(() => {});
  toggleShow.current = () => {
    if (!controls) return;
    if (start.fresh) return start.play();
    if (controls.player.getState().status !== "playing" && back && back.at !== null) return back.back();
    controls.player.toggle();
  };
  useEffect(() => {
    if (!controls) return;
    const run = () => toggleShow.current();
    controls.setToggle(run);
    window.addEventListener(TOGGLE_EVENT, run);
    return () => {
      controls.setToggle(null);
      window.removeEventListener(TOGGLE_EVENT, run);
    };
  }, [controls]);

  const skipIntro = () => {
    if (!controls || introView.skipTo === null) return;
    controls.player.seek(introView.skipTo);
    if (start.fresh) start.play();
    else controls.player.play();
  };

  const audio = <div className="narration-audio" hidden data-testid="narration" ref={audioBox} />;
  const introScreen = <IntroScreen view={introView} loading={controls ? loadingView(controls.images, controls.recordings) : null} onToggle={() => toggleShow.current()} onSkip={skipIntro} />;
  if (!controls || !moment || !marks) {
    return (
      <section className="player" data-testid="player" data-status="loading" aria-label="Show">
        {audio}
        {introScreen}
      </section>
    );
  }

  const { player, images } = controls;
  const { frame } = moment;
  const viewport = controls.show.timeline.viewport;
  const onLive = live?.view === "live";
  const asked = voice?.state.questionId ? (questions.find((question) => question.id === voice.state.questionId) ?? null) : null;
  const bridgeLine = voice?.bridgeView.line ?? null;
  const caption = bridgeLine ? { kind: "answer" as const, text: bridgeLine.text } : voice ? conversationCaption({ state: voice.state, saying: voice.saying, noted: voice.noted, question: asked }) : null;
  const spoken = caption && caption.kind === "answer" && said !== null && caption.text === said.text ? { ...caption, words: said.words, spokenWords: said.spoken } : caption;
  const veil = voice?.bridgeView ?? null;
  const ended = state.status === "ended" && !onLive && !veil?.shown;
  const current = chapters.find((chapter) => chapter.pointIndex === frame.pointIndex) ?? null;
  const project = projectName(recap.session.cwd);
  const surfaces = heldSurfaces(frame.layout, onLive);
  const surface = shownSurface(frame, onLive, chosen, pointing?.pointIndex === frame.pointIndex);
  const visual = stageVisualAt(controls.show, frame);
  const swap = surfaces.length > 1 ? <SurfaceSwitch shown={surface} visual={visualName(frame)} onChoose={(picked) => choice?.choose(picked, onLive)} /> : null;

  return (
    <section className="player" data-testid="player" data-status={state.status} data-time={Math.round(state.time)} data-point={frame.pointIndex} aria-label="Show" style={{ "--frame-ratio": viewport.width / viewport.height } as CSSProperties}>
      {audio}
      {introScreen}
      <Stage
        surface={surface}
        surfaces={surfaces}
        viewport={viewport}
        dimmed={ended}
        chrome={(slot) => <Chrome project={project} title={recap.brief?.title ?? ""} slot={slot} swap={swap} />}
        veil={
          <>
            <div className="stage-veil" data-testid="bridge-veil" data-shown={veil?.shown || undefined} aria-hidden={!veil?.shown}>
              <span className="stage-veil-title">{BRIDGE_TITLE}</span>
              <span className="stage-veil-point" data-testid="bridge-point">
                {veil?.title ?? ""}
              </span>
            </div>
            {state.status === "loading" && !onLive && <StageLoading images={images} recordings={controls.recordings} />}
          </>
        }
        screen={<LiveStage frame={frame} viewport={viewport} images={images} />}
        side={
          visual?.scene ? (
            <VisualBoundary key={`visual-${visual.pointIndex}`}>
              <VisualView scene={visual.scene} time={visual.current ? state.time : visual.time} playing={visual.current && state.status === "playing"} />
            </VisualBoundary>
          ) : visual?.diagram ? (
            <DiagramView key={visual.diagram.pointIndex} diagram={visual.diagram} />
          ) : null
        }
        over={ended ? <EndCard duration={player.timeline.duration} points={chapters.length} brief={recap.brief} onReplay={() => player.playFrom(0)} onAsk={() => voice?.openPanel("ask")} /> : null}
      />
      <div className="player-bar controls">
        <Timeline player={player} time={state.time} marks={marks} chapters={chapters} current={current} />
        <VoiceRow
          speaking={state.status === "playing"}
          lead={
            <Transport
              player={player}
              state={state}
              last={chapters[chapters.length - 1]?.pointIndex === frame.pointIndex}
              images={images}
              recordings={controls.recordings}
              onToggle={() => toggleShow.current()}
              lead={<BackToShowButton hidden={onLive || live?.reason != null} />}
            />
          }
          after={
            <>
              <Position time={state.time} duration={player.timeline.duration} current={current} />
              <SoundControl narration={narration} />
            </>
          }
        >
          <Captions lines={lines} current={frame.cueIndex} spokenWords={frame.spokenWords} spoken={spoken} />
        </VoiceRow>
      </div>
    </section>
  );
}

const LOADING_INTRO: IntroView = { ...NO_INTRO, shown: true, centre: "loading" };
const EMPTY_TIMELINE: ShowTimeline = { duration: 0, viewport: { width: 1280, height: 800 }, segments: [], points: [] };
const NO_RECORDINGS: Recordings = { urls: new Map<string, string>(), total: 0, settled: 0, ready: true };

