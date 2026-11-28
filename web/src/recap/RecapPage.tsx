import { useEffect, useMemo } from "react";
import type { RecapView } from "../../../src/recap.js";
import { usePolled } from "../api";
import { AskTab } from "../ask/AskTab";
import { ConversationProvider } from "../ask/ConversationProvider";
import { ChangesProvider } from "../changes/ChangesProvider";
import { ChangesTab, ChangesTabLabel } from "../changes/ChangesTab";
import { Chip } from "../Chip";
import { RECAP_STATUS, type Label } from "../format";
import { LiveProvider } from "../live/LiveProvider";
import { BriefTab } from "../panel/BriefTab";
import { SidePanel } from "../panel/SidePanel";
import { Player } from "../player/Player";
import { ReturnProvider } from "../player/ReturnToShow";
import { isPlayable, showKey, ShowProvider, type PlayableRecap } from "../player/ShowProvider";
import { useReplacedRecap } from "../player/voiceSwitch";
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

function RecapLayout({ recap, status, playable }: { recap: RecapView; status: Label; playable: boolean }) {
  const voice = useVoice();
  const open = voice?.panelOpen ?? true;
  return (
    <div className="recap-page" data-testid="recap" data-status={recap.status} data-panel={open ? "open" : "closed"}>
      <header className="recap-header">
        <a className="brand" href="/">
          RECAPP
        </a>
        <h1 className="recap-title" title={recap.brief?.title}>
          {recap.brief?.title ?? "Preparing a recap of this thread"}
        </h1>
        <Chip label={status} testId="recap-status" />
        {!playable && <PanelToggle />}
      </header>
      <main className="recap-main">
        {playable ? (
          <>
            {recap.status !== "ready" && <Preparation recap={recap} compact />}
            <Player />
          </>
        ) : (
          <Preparation recap={recap} />
        )}
      </main>
      <SidePanel
        tabs={[
          { id: "brief", label: "Brief", content: <BriefTab recap={recap} /> },
          { id: "ask", label: "History", content: <AskTab /> },
          { id: "changes", label: <ChangesTabLabel />, content: <ChangesTab /> },
        ]}
      />
    </div>
  );
}

export function RecapPage({ id }: { id: string }) {
  const polled = usePolled<RecapView>(`/api/recaps/${encodeURIComponent(id)}`, POLL_MS, settled);
  const replaced = useReplacedRecap(id);
  const loaded = replaced && polled.state === "ready" ? { state: "ready" as const, data: replaced } : polled;
  const title = loaded.state === "ready" ? loaded.data.brief?.title : undefined;
  const playable = useStablePlayable(loaded.state === "ready" ? loaded.data : null);

  useEffect(() => {
    document.title = title ? `${title} · RECAPP` : "RECAPP";
  }, [title]);

  if (loaded.state === "loading") {
    return (
      <div className="page-message">
        <a className="brand" href="/">
          RECAPP
        </a>
        <p className="muted">Loading the recap…</p>
      </div>
    );
  }

  if (loaded.state === "missing") {
    return (
      <div className="page-message" data-testid="missing">
        <a className="brand" href="/">
          RECAPP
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
    <ShowProvider recap={playable?.recap ?? null}>
      <ReturnProvider recapId={recap.id}>
        <LiveProvider recap={playable?.recap ?? null}>
          <ConversationProvider recap={recap}>
            <ChangesProvider recap={recap}>
              <VoiceProvider recap={recap}>
                <RecapLayout recap={recap} status={status} playable={playable !== null} />
              </VoiceProvider>
            </ChangesProvider>
          </ConversationProvider>
        </LiveProvider>
      </ReturnProvider>
    </ShowProvider>
  );
}
