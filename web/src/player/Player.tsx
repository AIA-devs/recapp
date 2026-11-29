import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import type { PlayerController, PlayerState } from "../../../src/player/controller.js";
import type { RecapView } from "../../../src/recap.js";
import { diagramOf, sceneOfPoint, shownLayout, stageSwitchTo, type StageChoice } from "../../../src/player/frame.js";
import { introAt, introOf, NO_INTRO, type IntroView } from "../../../src/player/intro.js";
import { loadingView } from "../../../src/player/loading.js";
import { NO_OUTRO, OUTRO_HOLD_MS, outroAt, outroOf } from "../../../src/player/outro.js";
import { marksOf, playablePoints } from "../../../src/player/timeline.js";
import { answersOf, askedQuestion, dockMode, matchAnswer } from "../../../src/player/answers.js";
import { BRIDGE_TITLE } from "../../../src/voice/bridge.js";
import { conversationCaption } from "../../../src/voice/view.js";
import { useQuestions } from "../ask/ConversationProvider";
import { useChanges, useChangesState } from "../changes/ChangesProvider";
import { projectName } from "../format";
import { useLive } from "../live/LiveProvider";
import { LiveStage } from "../live/LiveStage";
import { VoiceRow } from "../voice/MicButton";
import { useSaidWords, useVoice } from "../voice/VoiceProvider";
import { Captions, type CaptionLine } from "./Captions";
import { Chrome } from "./Chrome";
import { Transport } from "./Controls";
import { DiagramView } from "./Diagram";
import { noticeEnded, useEmbedStart, useEndedNotice } from "./embed";
import { AskChips, AskDock, offerPrepared, useAnswer } from "./Answers";
import { EndCard } from "./EndCard";
import { IntroScreen } from "./Intro";
import { OutroScreen } from "./Outro";
import { loadLibrary } from "./library";
import { drawDiagram } from "./mermaid";
import { BackToShowButton, useReturnToShow } from "./ReturnToShow";
import { useMoment, useShowControls } from "./ShowProvider";
import { AheadVisual } from "./AheadVisual";
import { Stage, StageSwitch } from "./Stage";
import { StageLoading } from "./StageLoading";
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

function noChoice(): StageChoice | null {
  return null;
}

function NarratedSound({ player, recordings, state, away }: { player: PlayerController; recordings: Recordings; state: PlayerState; away: boolean }) {
  const audioBox = useRef<HTMLDivElement>(null);
  const narration = useNarration(audioBox, player, recordings, state, away);
  return (
    <>
      <div className="narration-audio" hidden data-testid="narration" ref={audioBox} />
      <SoundControl narration={narration} />
    </>
  );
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
  const show = controls?.show;
  const changes = useChanges();
  const changeList = useChangesState().changes;

  const chapters = useMemo<Chapter[]>(
    () => (show ? playablePoints(show.timeline).map((pointIndex, index) => ({ pointIndex, number: index + 1, title: show.points[pointIndex]?.title ?? "" })) : []),
    [show],
  );
  const marks = useMemo(() => (show ? marksOf(show.timeline, show.points) : null), [show]);
  const answers = useMemo(() => (show ? answersOf(show.points) : []), [show]);
  const pick = useAnswer();
  useEffect(() => {
    if (answers.length === 0) return;
    return offerPrepared((text) => {
      const found = matchAnswer(text, answers);
      if (found) pick(found);
      return found !== null;
    });
  }, [answers, pick]);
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

  const fallbackState = useMemo<PlayerState>(() => ({ time: 0, status: "loading" }), []);
  const state = moment?.state ?? fallbackState;
  const away = live?.view === "live" || back?.at != null;
  const chosen = useSyncExternalStore(controls?.stage.subscribe ?? noSubscription, controls?.stage.get ?? noChoice);
  const taken = live?.view === "live";
  const wasTaken = useRef(taken);
  useEffect(() => {
    if (taken && !wasTaken.current) controls?.stage.set(null);
    wasTaken.current = taken;
  }, [taken, controls]);
  const start = useEmbedStart(embed, controls?.player ?? null, state.status);
  const outro = useMemo(() => (show ? outroOf(show) : null), [show]);
  useEndedNotice(embed && answers.length === 0, state.status, outro ? OUTRO_HOLD_MS : 0);
  const playerNow = controls?.player ?? null;
  useEffect(() => {
    if (!playerNow) return;
    return playerNow.onAnswered((pointIndex) => {
      if (answers.find((answer) => answer.pointIndex === pointIndex)?.then === "install") noticeEnded(embed);
    });
  }, [playerNow, answers, embed]);
  const outroView = useMemo(() => outroAt(outro, state.time), [outro, state.time]);
  const [outroClosed, setOutroClosed] = useState(false);
  useEffect(() => {
    if (!outroView.shown && state.answering === undefined) setOutroClosed(false);
  }, [outroView.shown, state.answering]);

  const noteAt = moment ? show?.points[moment.frame.pointIndex]?.beats[moment.frame.beatIndex]?.note ?? null : null;
  const notePoint = moment?.frame.pointIndex ?? -1;
  const noting = state.status === "playing" ? noteAt : null;
  const opened = useRef<number | null>(null);
  const noted = useRef(new Set<string>());
  const changeListRef = useRef(changeList);
  changeListRef.current = changeList;
  useEffect(() => {
    if (!noting || !changes) return;
    if (opened.current === notePoint) return;
    if (!noted.current.has(noting) && !changeListRef.current.some((change) => change.text === noting)) {
      noted.current.add(noting);
      void changes.add(noting, { quiet: true });
    }
    voice?.openPanel("changes");
    opened.current = notePoint;
  }, [noting, notePoint, changes, voice]);
  useEffect(() => {
    if (opened.current === null || opened.current === notePoint) return;
    opened.current = null;
    voice?.setPanelOpen(false);
  }, [notePoint, voice]);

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

  const introScreen = <IntroScreen view={introView} loading={controls ? loadingView(controls.images, controls.recordings) : null} onToggle={() => toggleShow.current()} onSkip={skipIntro} />;
  if (!controls || !moment || !marks) {
    return (
      <section className="player" data-testid="player" data-status="loading" aria-label="Show">
        {introScreen}
      </section>
    );
  }

  const { player, images } = controls;
  const { frame } = moment;
  const viewport = controls.show.timeline.viewport;
  const onLive = live?.view === "live";
  const asked = voice?.state.questionId ? (questions.find((question) => question.id === voice.state.questionId) ?? null) : null;
  const answering = state.answering ?? null;
  const question = answering === null ? null : (answers.find((answer) => answer.pointIndex === answering)?.ask ?? null);
  const asking = askedQuestion(controls.show.points, frame.pointIndex, frame.beatIndex);
  const ownLine = voice?.bridgeView.line ?? voice?.guideView.line ?? null;
  const caption = ownLine ? { kind: "answer" as const, text: ownLine.text } : voice ? conversationCaption({ state: voice.state, saying: voice.saying, noted: voice.noted, question: asked }) : null;
  const told = answering !== null && caption !== null && caption.kind !== "answer" ? null : caption;
  const voiced = told && told.kind === "answer" && said !== null && told.text === said.text ? { ...told, words: said.words, spokenWords: said.spoken } : told;
  const spoken = voiced ?? (asking === null ? null : { kind: "said" as const, text: asking });
  const veil = voice?.bridgeView ?? null;
  const ended = state.status === "ended" && !onLive && !veil?.shown;
  const chipsNow = controls.show.points[frame.pointIndex]?.beats[frame.beatIndex]?.chips === true;
  const dock = dockMode({ state, fresh: start.fresh, chips: chipsNow || asking !== null, away: onLive || veil?.shown === true || ended });
  const askOwn = () => {
    player.pause();
    voice?.openPanel("ask");
  };
  const backFromAnswer = () => {
    if (live?.view === "live") live.showSnapshots();
    player.leaveAnswer(true);
  };
  const range = answering === null ? null : (player.timeline.points[answering] ?? null);
  const shownTime = range ? Math.max(0, state.time - range.start) : state.time;
  const shownLength = range ? range.end - range.start : player.end;
  const barTime = answering === null ? state.time : (player.returnTime ?? player.end);
  const invite = !onLive && !ended && controls.show.points[frame.pointIndex]?.beats[frame.beatIndex]?.mic === true;
  const current = question !== null ? { pointIndex: answering ?? -1, number: 0, title: question } : (chapters.find((chapter) => chapter.pointIndex === frame.pointIndex) ?? null);
  const project = projectName(recap.session.cwd);
  const use = { pageInUse: onLive, chosen, time: state.time, playing: state.status === "playing" };
  const layout = shownLayout(frame.layout, use);
  const swap = stageSwitchTo(frame.mixed, frame.layout, use);
  const choose = () => {
    if (!swap) return;
    const active = document.activeElement;
    if (swap === "diagram" && active instanceof HTMLElement && active.closest(".stage-screen")) active.blur();
    player.pause();
    controls.stage.set({ layout: swap, at: player.getState().time });
  };

  return (
    <section className="player" data-testid="player" data-status={state.status} data-time={Math.round(state.time)} data-point={frame.pointIndex} aria-label="Show" style={{ "--frame-ratio": viewport.width / viewport.height } as CSSProperties}>
      {introScreen}
      <OutroScreen
        view={outroClosed ? NO_OUTRO : outroView}
        onToggle={() => toggleShow.current()}
        onClose={() => setOutroClosed(true)}
        onReplay={() => player.playFrom(0)}
        asks={answers.length > 0 ? <AskChips answers={answers} onPick={pick} onOwn={() => {
              setOutroClosed(true);
              askOwn();
            }} onInstall={embed ? () => noticeEnded(embed) : undefined} /> : null}
      />
      <Stage
        layout={layout}
        ahead={<AheadVisual show={controls.show} time={state.time} />}
        switcher={swap ? <StageSwitch to={swap} onClick={choose} /> : null}
        viewport={viewport}
        dimmed={ended}
        chrome={(slot) => <Chrome project={project} title={recap.brief?.title ?? ""} slot={slot} />}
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
        screen={<LiveStage frame={frame} viewport={viewport} images={images} shown={layout === "browser"} />}
        side={
          frame.scene ? (
            <VisualBoundary key={`visual-${frame.scene.pointIndex}`}>
              <VisualView scene={frame.scene} time={state.time} playing={state.status === "playing"} />
            </VisualBoundary>
          ) : frame.diagram ? (
            <DiagramView key={frame.diagram.pointIndex} diagram={frame.diagram} />
          ) : null
        }
        over={
          <>
            {ended && (
              <EndCard duration={player.end} points={chapters.length} brief={recap.brief} onReplay={() => player.playFrom(0)} onAsk={() => {
                  voice?.openPanel("ask");
                  live?.showLive();
                }}>
                {answers.length > 0 && <AskChips answers={answers} onPick={pick} />}
              </EndCard>
            )}
            <AskDock mode={dock} answers={answers} question={question} asking={asking} onPick={pick} onOwn={askOwn} onBack={backFromAnswer} />
          </>
        }
      />
      <div className="player-bar controls">
        <Timeline player={player} time={barTime} marks={marks} chapters={chapters} current={current} />
        <VoiceRow
          speaking={state.status === "playing"}
          invite={invite}
          lead={
            <Transport
              player={player}
              state={state}
              last={chapters[chapters.length - 1]?.pointIndex === frame.pointIndex}
              images={images}
              recordings={controls.recordings}
              onToggle={() => toggleShow.current()}
              lead={<BackToShowButton hidden={live?.reason != null || answering !== null} />}
            />
          }
          after={
            <>
              <Position time={shownTime} duration={shownLength} current={current} />
              <NarratedSound player={player} recordings={controls.recordings} state={state} away={away} />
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
