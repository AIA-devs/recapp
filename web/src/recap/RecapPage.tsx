import { useEffect, useMemo, useState } from "react";
import type { RecapView } from "../../../src/recap.js";
import { usePolled } from "../api";
import { AskTab } from "../ask/AskTab";
import { ConversationProvider } from "../ask/ConversationProvider";
import { ChangesProvider } from "../changes/ChangesProvider";
import { ChangesTab, ChangesTabLabel } from "../changes/ChangesTab";
import { Chip } from "../Chip";
import { projectName, RECAP_STATUS, type Label } from "../format";
import { LiveProvider } from "../live/LiveProvider";
import { hasLivePage } from "../live/page";
import { SidePanel } from "../panel/SidePanel";
import { Player } from "../player/Player";
import { ReturnProvider } from "../player/ReturnToShow";
import { isPlayable, showKey, ShowProvider, type PlayableRecap } from "../player/ShowProvider";
import { useReplacedRecap } from "../player/voiceSwitch";
import { RecapsProvider } from "../recaps/RecapsProvider";
import { RecapsTab, RecapsTabLabel } from "../recaps/RecapsTab";
import { STATIC_BASE } from "../static/mode";
import { Logo } from "../Icon";
import { Crumbs } from "../player/Chrome";
import { embedMode } from "../player/embed";
import { PanelToggle } from "../voice/MicButton";
import { useVoice, VoiceProvider } from "../voice/VoiceProvider";
import { Preparation } from "./Preparation";

const POLL_MS = 1500;

function settled(recap: RecapView): boolean {
  return recap.status !== "preparing";
}

function useStablePlayable(recap: RecapView | null): { key: string; recap: PlayableRecap } | null {
  const playable = recap !== null && isPlayable(recap) ? recap : null;
  const key = playable ? showKey(playable) : "";
  return useMemo(() => (playable ? { key, recap: playable } : null), [key]);
}

function RecapLayout({ recap, status, playable, embed }: { recap: RecapView; status: Label; playable: boolean; embed: boolean }) {
  const voice = useVoice();
  const open = voice?.panelOpen ?? true;
  return (
    <div className="recap-page" data-testid="recap" data-status={recap.status} data-panel={open ? "open" : "closed"} data-playable={playable || undefined} data-embed={embed || undefined}>
      {!playable && (
        <header className="recap-header">
          <a className="brand" href="/" title="All recapps">
            <Logo />
          </a>
          <Crumbs project={projectName(recap.session.cwd)} title={recap.brief?.title ?? ""} />
          <Chip label={status} testId="recap-status" />
          <PanelToggle />
        </header>
      )}
      <div className="recap-split">
        <main className="recap-main">
          {playable ? (
            <>
              {recap.status !== "ready" && <Preparation recap={recap} compact />}
              <Player recap={recap} embed={embed} />
            </>
          ) : (
            <Preparation recap={recap} />
          )}
        </main>
        <SidePanel
          tabs={[
            { id: "ask", label: "Ask", content: <AskTab /> },
            { id: "changes", label: <ChangesTabLabel />, content: <ChangesTab /> },
            ...(STATIC_BASE === null ? [{ id: "recaps", label: <RecapsTabLabel />, content: <RecapsTab /> }] : []),
          ]}
        />
      </div>
    </div>
  );
}

export function RecapPage({ id }: { id: string }) {
  const polled = usePolled<RecapView>(`/api/recaps/${encodeURIComponent(id)}?watching`, POLL_MS, settled);
  const replaced = useReplacedRecap(id);
  const loaded = replaced && polled.state === "ready" ? { state: "ready" as const, data: replaced } : polled;
  const title = loaded.state === "ready" ? loaded.data.brief?.title : undefined;
  const playable = useStablePlayable(loaded.state === "ready" ? loaded.data : null);
  const [embed] = useState(() => embedMode() !== null);

  useEffect(() => {
    document.title = title ? `${title} · RECAPP` : "RECAPP";
  }, [title]);

  if (loaded.state === "loading") {
    return (
      <div className="page-message">
        <a className="brand" href="/">
          <Logo />
        </a>
        <p className="muted">Loading the recap…</p>
      </div>
    );
  }

  if (loaded.state === "missing") {
    return (
      <div className="page-message" data-testid="missing">
        <a className="brand" href="/">
          <Logo />
        </a>
        <h1>{loaded.message}</h1>
        <p>
          <a href="/">See all recaps</a>
        </p>
      </div>
    );
  }

  const recap = loaded.data;
  const status = RECAP_STATUS[recap.status] ?? RECAP_STATUS.preparing;

  return (
    <ShowProvider recap={playable?.recap ?? null} preparing={recap.status === "preparing"}>
      <ReturnProvider recapId={recap.id} live={hasLivePage(playable?.recap ?? null)}>
        <LiveProvider recap={playable?.recap ?? null}>
          <ConversationProvider recap={recap}>
            <RecapsProvider recap={recap}>
              <ChangesProvider recap={recap}>
                <VoiceProvider recap={recap} deferMic={embed}>
                  <RecapLayout recap={recap} status={status} playable={playable !== null} embed={embed} />
                </VoiceProvider>
              </ChangesProvider>
            </RecapsProvider>
          </ConversationProvider>
        </LiveProvider>
      </ReturnProvider>
    </ShowProvider>
  );
}
