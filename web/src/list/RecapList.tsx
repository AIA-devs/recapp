import { useEffect } from "react";
import type { RecapSummary } from "../../../src/recap.js";
import { usePolled } from "../api";
import { Chip } from "../Chip";
import { RECAP_STATUS, clock, stageName } from "../format";
import { Logo } from "../Icon";
import { Identicon } from "./Identicon";
import "./list.css";

const POLL_MS = 3000;
const MOMENT: Intl.DateTimeFormatOptions = { year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" };

function counts(recaps: RecapSummary[]): string {
  const total = `${recaps.length} ${recaps.length === 1 ? "recapp" : "recapps"}`;
  const parts = (["ready", "preparing", "failed"] as const)
    .map((status) => ({ status, count: recaps.filter((recap) => recap.status === status).length }))
    .filter((part) => part.count > 0)
    .map((part) => `${part.count} ${part.status}`);
  return [total, ...parts].join(" · ");
}

function note(recap: RecapSummary): string | null {
  if (recap.status === "failed") return "—";
  if (recap.status === "preparing") return recap.stage ? `${stageName(recap.stage.name)} · ${recap.stage.index} of ${recap.stage.total}` : null;
  return typeof recap.durationMs === "number" ? clock(recap.durationMs) : "—";
}

export function RecapList() {
  const loaded = usePolled<RecapSummary[]>("/api/recaps", POLL_MS);

  useEffect(() => {
    document.title = "RECAPP";
  }, []);

  return (
    <div className="home" data-testid="recap-list">
      <header className="home-bar">
        <a className="brand" href="/">
          <Logo />
        </a>
      </header>
      <main className="home-content">
        <div className="home-head">
          <div className="home-heading">
            <h1 className="home-title">recapps</h1>
            <p className="home-lead">Talk through what your coding agents built instead of reading it.</p>
          </div>
          {loaded.state === "ready" && <p className="home-counts">{counts(loaded.data)}</p>}
        </div>
        {loaded.state === "loading" && <p className="home-quiet">Loading…</p>}
        {loaded.state === "missing" && <p className="home-quiet">{loaded.message}</p>}
        {loaded.state === "ready" && loaded.data.length === 0 && (
          <div className="home-empty">
            <p className="home-quiet">No recapps yet.</p>
            <p className="home-quiet">Run recapp start from an agent thread to prepare one.</p>
          </div>
        )}
        {loaded.state === "ready" && loaded.data.length > 0 && (
          <ul className="home-list">
            {loaded.data.map((recap) => {
              const side = note(recap);
              return (
                <li key={recap.id}>
                  <a className="home-item" href={`/r/${recap.id}`} data-testid="recap-link">
                    <Identicon id={recap.id} />
                    <span className="home-item-body">
                      <span className="home-item-head">
                        <Chip label={RECAP_STATUS[recap.status] ?? RECAP_STATUS.preparing} />
                        <span className="home-item-title">{recap.title ?? "Preparing a recapp"}</span>
                        {side !== null && <span className="home-item-note">{side}</span>}
                      </span>
                      <span className="home-item-meta">
                        {recap.focus ? `${recap.focus} · ` : ""}
                        {recap.agent} · {recap.cwd} · {new Date(recap.createdAt).toLocaleString(undefined, MOMENT)}
                      </span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ul>
        )}
      </main>
    </div>
  );
}
