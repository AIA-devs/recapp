import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import type { PlayerController, PlayerState } from "../../../src/player/controller.js";
import type { RecapView } from "../../../src/recap.js";
import { diagramOf, galleryOf, sceneOfPoint, shownLayout, stageSwitchTo, type StageChoice } from "../../../src/player/frame.js";
import { chatAt, chatIntroOf, NO_CHAT } from "../../../src/player/chat.js";
import { introAt, introOf, NO_INTRO, type IntroView } from "../../../src/player/intro.js";
import { loadingView, preparingNote } from "../../../src/player/loading.js";
import { NO_OUTRO, OUTRO_HOLD_MS, outroAt, outroOf } from "../../../src/player/outro.js";
import { marksOf, playablePoints } from "../../../src/player/timeline.js";
import { answerView, dockMode } from "../../../src/player/answers.js";
import { BRIDGE_TITLE } from "../../../src/voice/bridge.js";
import { conversationCaption } from "../../../src/voice/view.js";
import { pictureUrl } from "../api";
import { useQuestions } from "../ask/ConversationProvider";
import { projectName } from "../format";
import { useLive } from "../live/LiveProvider";
import { LiveStage } from "../live/LiveStage";
import { SignInBanner } from "../live/SignInBanner";
import { VoiceRow } from "../voice/MicButton";
import { useSaidWords, useVoice } from "../voice/VoiceProvider";
import { Captions, type CaptionLine } from "./Captions";
import { Chrome } from "./Chrome";
import { Transport } from "./Controls";
import { DiagramView } from "./Diagram";
import { GalleryView } from "./Gallery";
import { RolePicker, StageCues, TypeQuestion, useRolePick } from "./Cues";
import { autoplayAsked, autoplayForced, noticeEnded, plainOutroAsked, useEmbedStart, useEndedNotice, usePlayingNotice } from "./embed";
import { AskChips, AskDock, useAnswers, useLeaveAnswer } from "./Answers";
import { useShowNotes } from "./ShowNotes";
import { PreparedStage } from "./Prepared";
import { chipAt } from "../../../src/player/cues.js";
import { EndCard } from "./EndCard";
import { ChatIntro } from "./ChatIntro";
import { IntroScreen } from "./Intro";
import { AskedBubble, ChangeCard, StageTag } from "./StageNotes";
import { ShowWait, useOpenQuestion } from "./Turns";
import { fieldOpen, turnBusy } from "./turnHub";
import { waitAt, waitSpots } from "../../../src/player/wait.js";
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
import { StagedViewer, useStagedActive, useStagedClock } from "./Staged";
import { Position, Timeline, type Chapter } from "./Timeline";
import { useNarration } from "./useNarration";
import type { Recordings } from "./useRecordings";
import { useScheme } from "./useScheme";
import { VisualBoundary, VisualView } from "./Visual";
import { opensInside, TurnLayer } from "./TurnLayer";
import { turnStillOpen, turnWindows } from "../../../src/player/turns.js";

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
  const openQuestion = useOpenQuestion();
  const show = controls?.show;

  const chapters = useMemo<Chapter[]>(
    () => (show ? playablePoints(show.timeline).map((pointIndex, index) => ({ pointIndex, number: index + 1, title: show.points[pointIndex]?.title ?? "" })) : []),
    [show],
  );
  const marks = useMemo(() => (show ? marksOf(show.timeline, show.points) : null), [show]);
  const { answers, pick } = useAnswers(show, controls?.player ?? null, embed);
  const leaveAnswer = useLeaveAnswer();
  useShowNotes(show, moment);
  const lines = useMemo<CaptionLine[]>(
    () =>
      show?.cues.map((cue) => {
        const segment = show.timeline.segments[cue.segmentIndex];
        const asked = segment ? show.points[segment.pointIndex]?.beats[segment.beatIndex]?.asked === true : false;
        return { text: cue.text, acting: cue.acting, words: cue.words?.map((word) => word.text), ...(asked ? { asked } : {}) };
      }) ?? [],
    [show],
  );

  useEffect(() => {
    show?.points.forEach((point, index) => {
      const diagram = diagramOf(point, index);
      if (diagram) void drawDiagram(diagram.source, scheme);
    });
  }, [show, scheme]);

  useEffect(() => {
    if (show?.points.some((point) => sceneOfPoint(point) !== null)) loadLibrary().catch(() => {});
  }, [show]);

  const pictures = useRef<HTMLImageElement[]>([]);
  useEffect(() => {
    pictures.current = (show?.points ?? []).flatMap((point, index) =>
      (galleryOf(point, index)?.images ?? []).map((image) => {
        const picture = new Image();
        picture.decoding = "async";
        picture.src = pictureUrl(recap.id, image.file);
        return picture;
      }),
    );
  }, [show, recap.id]);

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
  const start = useEmbedStart(embed, controls?.player ?? null, state.status, autoplayAsked(), autoplayForced());
  const outro = useMemo(() => (show ? outroOf(show) : null), [show]);
  const asksAtEnd = useMemo(() => show?.points.some((point) => point.ask === undefined && point.beats.some((beat) => beat.wait?.ask === true)) ?? false, [show]);
  useEndedNotice(embed && (answers.length === 0 || asksAtEnd), state.status, outro ? OUTRO_HOLD_MS : 0);
  usePlayingNotice(embed, state.status);
  const outroView = useMemo(() => outroAt(outro, state.time), [outro, state.time]);
  const [outroClosed, setOutroClosed] = useState(false);
  useEffect(() => {
    if (!outroView.shown && state.answering === undefined) setOutroClosed(false);
  }, [outroView.shown, state.answering]);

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
    if (controls.player.getState().held) return leaveAnswer();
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

  const chatIntro = useMemo(() => (show ? chatIntroOf(show) : null), [show]);
  const chatView = useMemo(() => (begun ? chatAt(chatIntro, state.time) : NO_CHAT), [chatIntro, state.time, begun]);
  const roles = useRolePick(show?.points ?? [], intro, state.time, { loading, started: begun }, () => {
    if (start.fresh) start.play();
    else if (controls && controls.player.getState().status !== "playing") controls.player.play();
  });

  const jumpTo = (time: number | null) => {
    if (!controls || time === null) return;
    controls.player.seek(time);
    if (start.fresh) start.play();
    else controls.player.play();
  };
  const skipIntro = () => jumpTo(introView.skipTo);

  const introScreen = (
    <>
      <IntroScreen view={introView} loading={controls ? loadingView(controls.images, controls.recordings) : null} paused={begun && state.status === "paused"} side={chatIntro && chatView.shown ? <ChatIntro scene={chatIntro.scene} view={chatView} link={chatIntro.scene.link ? chatIntro.scene.link.replace("{id}", recap.id) : null} onRun={() => jumpTo(chatView.runAt)} /> : null} onToggle={() => toggleShow.current()} onSkip={skipIntro} />
      {introView.shown && <RolePicker pick={roles.pick} onRole={roles.choose} />}
    </>
  );
  const clockShown = useStagedClock(state.time, controls?.player.timeline.duration ?? 0);
  const stagedNow = useStagedActive();
  const turnBusyNow = useSyncExternalStore(turnBusy.subscribe, turnBusy.get);
  const fieldNow = useSyncExternalStore(fieldOpen.subscribe, fieldOpen.get);
  const stops = useMemo(() => (show ? waitSpots(show) : []), [show]);
  if (!controls || !moment || !marks) {
    return (
      <section className="player" data-testid="player" data-status="loading" aria-label="Show">
        {introScreen}
      </section>
    );
  }

  const { player, images } = controls;
  const { frame } = moment;
  const preparing = state.preparing ? preparingNote(player.timeline, chapters) : null;
  const viewport = controls.show.timeline.viewport;
  const onLive = live?.view === "live";
  const asked = voice?.state.questionId ? (questions.find((question) => question.id === voice.state.questionId) ?? null) : null;
  const { answering, question, asking, chips, ...shown } = answerView(answers, controls.show.points, player.timeline, state, frame, player.returnTime);
  const ownLine = voice?.bridgeView.line ?? voice?.guideView.line ?? null;
  const caption = ownLine ? { kind: "answer" as const, text: ownLine.text } : voice ? conversationCaption({ state: voice.state, saying: voice.saying, noted: voice.noted, question: asked }) : null;
  const told = answering !== null && caption !== null && caption.kind !== "answer" ? null : caption;
  const heard = told && told.kind === "answer" && said !== null && told.text === said.text ? { ...told, words: said.words, spokenWords: said.spoken } : told;
  const staged = voice?.stagedWho ? (voice.typing !== null ? `${voice.typing}▍` : (voice.state.phase === "hearing" || voice.state.phase === "transcribing") && voice.heard ? `${voice.heard}…` : null) : null;
  const typed = staged !== null && voice?.stagedWho ? { kind: "said" as const, text: staged, who: voice.stagedWho } : null;
  const voiced = typed ?? (heard && voice?.stagedWho && (heard.kind === "said" || heard.kind === "hearing") ? { ...heard, who: voice.stagedWho } : heard);
  const spoken = voiced ?? (asking === null ? null : { kind: "asked" as const, text: asking });
  const veil = voice?.bridgeView ?? null;
  const ended = state.status === "ended" && !onLive && !veil?.shown;
  const dock = dockMode({ state, fresh: start.fresh, chips, away: onLive || veil?.shown === true || ended || stagedNow || introView.shown || chatView.shown || turnBusyNow || fieldNow });
  const askOwn = () => {
    player.pause();
    voice?.openPanel("ask");
  };
  const current = question !== null ? { pointIndex: answering ?? -1, number: 0, title: question } : (chapters.find((chapter) => chapter.pointIndex === frame.pointIndex) ?? null);
  const hands = recap.presentation?.hands ?? null;
  const turnNow = turnStillOpen(turnWindows(controls.show.timeline, controls.show.points), state.time)?.turn ?? null;
  const talkTurn = turnNow !== null && (turnNow.expect === "ask" || turnNow.expect === "change");
  const invite = !ended && (talkTurn || (!onLive && controls.show.points[frame.pointIndex]?.beats[frame.beatIndex]?.mic === true));
  const pointTag = controls.show.points[frame.pointIndex]?.tag ?? null;
  const beatNow = controls.show.points[frame.pointIndex]?.beats[frame.beatIndex] ?? null;
  const wishedTag = chipAt(controls.show.points[frame.pointIndex]?.beats, frame.beatIndex) ?? pointTag;
  const drawn = frame.layout === "diagram" && (frame.scene !== null || frame.diagram !== null || frame.gallery !== null);
  const opens = hands?.signs === true && frame.scene !== null && opensInside(frame.scene.scene.visual.data);
  const liveTag = wishedTag ?? (hands?.signs === true ? "Live app · click anything" : null);
  const tag = drawn && !onLive && !ended && !chatView.shown && state.status !== "loading" ? (wishedTag ?? (opens ? "Boxes open · click one to go inside" : null)) : null;
  const typeShown = voice !== null && embed && !ended;
  const turnWaiting = turnWindows(controls.show.timeline, controls.show.points).some((window) => state.time >= window.waitFrom && state.time < window.end);
  const waitingNow = !onLive && !ended && ((state.status === "playing" && turnWaiting) || (state.status === "paused" && state.answering === undefined && waitAt(stops, state.time)?.wait.ask === true));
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
        asks={answers.length > 0 && !asksAtEnd && !(embed && plainOutroAsked()) ? <AskChips answers={answers} onPick={pick} typed onOwn={() => {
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
            {state.status === "loading" && !onLive && <StageLoading images={images} recordings={controls.recordings} preparing={preparing} />}
            {state.status !== "loading" && !ended && <TurnLayer hands={hands} onPage={layout === "browser"} />}
            {tag !== null && <StageTag text={tag} />}
            <SignInBanner />
            <ShowWait show={controls.show} player={player} state={state} away={onLive} onDiagram={frame.layout === "diagram"} lifted={answers.length > 0} />
            {beatNow?.asked && !onLive && state.status === "playing" && dock === "hidden" && <AskedBubble text={beatNow.text} share={frame.progress} />}
            {beatNow?.card && !onLive && <ChangeCard text={beatNow.card} agent={chatIntro?.scene.agent ?? "the agent"} next={`Next: ${chatIntro?.scene.agent ?? "the agent"} makes it, and your next recap shows you the result.`} />}
            <StageCues beats={controls.show.points[frame.pointIndex]?.beats} beatIndex={frame.beatIndex} hidden={onLive || ended || introView.shown} />
            <PreparedStage paused={state.status === "paused"} hidden={ended || introView.shown} />
          </>
        }
        screen={<LiveStage frame={frame} viewport={viewport} images={images} shown={layout === "browser"} tag={liveTag} />}
        side={
          frame.scene ? (
            <VisualBoundary key={`visual-${frame.scene.pointIndex}`}>
              <VisualView scene={frame.scene} time={state.time} playing={state.status === "playing"} />
            </VisualBoundary>
          ) : frame.diagram ? (
            <DiagramView key={frame.diagram.pointIndex} diagram={frame.diagram} />
          ) : frame.gallery ? (
            <GalleryView key={`gallery-${frame.gallery.pointIndex}`} gallery={frame.gallery} recapId={recap.id} />
          ) : null
        }
        over={
          <>
            {ended && (
              <EndCard duration={player.end + (clockShown.duration - player.timeline.duration)} points={chapters.length} brief={recap.brief} onReplay={() => player.playFrom(0)} onAsk={() => {
                  voice?.openPanel("ask");
                  live?.showLive();
                }}>
                {answers.length > 0 && <AskChips answers={answers} onPick={pick} />}
              </EndCard>
            )}
            <AskDock mode={dock} answers={answers} question={question} asking={asking} onPick={pick} onOwn={askOwn} onBack={leaveAnswer} backLabel={(player.returnTime ?? 0) >= player.end ? "Back to the questions" : "Back to the show"} />
            <StagedViewer hidden={turnBusyNow} />
          </>
        }
      />
      <div className="player-bar controls">
        <Timeline player={player} time={shown.barTime} marks={marks} chapters={chapters} current={current} />
        <VoiceRow
          speaking={state.status === "playing" && !waitingNow}
          waiting={waitingNow ? "Your turn" : null}
          invite={invite}
          micLabel={hands?.signs && !introView.shown && !typeShown ? (talkTurn ? "Talk or type" : "Ask me") : null}
          typing={!typeShown}
          onAsk={() => {
            player.pause();
            openQuestion();
          }}
          lead={
            <Transport
              player={player}
              state={state}
              last={chapters[chapters.length - 1]?.pointIndex === frame.pointIndex}
              images={images}
              recordings={controls.recordings}
              preparing={preparing}
              onToggle={() => toggleShow.current()}
              lead={<BackToShowButton hidden={live?.reason != null || answering !== null || stagedNow} />}
            />
          }
          after={
            <>
              <Position time={answering !== null ? shown.time : shown.time + (clockShown.time - state.time)} duration={answering !== null ? shown.length : shown.length + (clockShown.duration - player.timeline.duration)} current={current} />
              <NarratedSound player={player} recordings={controls.recordings} state={state} away={away} />
              <TypeQuestion
                onType={
                  typeShown && voice !== null && !voice.panelOpen
                    ? () => {
                        player.pause();
                        openQuestion();
                      }
                    : null
                }
              />
            </>
          }
        >
          <Captions lines={lines} current={frame.cueIndex} spokenWords={state.status === "paused" ? null : frame.spokenWords} spoken={spoken} />
        </VoiceRow>
      </div>
    </section>
  );
}

const LOADING_INTRO: IntroView = { ...NO_INTRO, shown: true, centre: "loading" };
