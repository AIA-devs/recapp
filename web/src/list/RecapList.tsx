import { useEffect } from "react";
import type { RecapSummary } from "../../../src/recap.js";
import { usePolled } from "../api";
import { Chip } from "../Chip";
import { RECAP_STATUS, when } from "../format";

const POLL_MS = 3000;

export function RecapList() {
  const loaded = usePolled<RecapSummary[]>("/api/recaps", POLL_MS);

  useEffect(() => {
    document.title = "RECAPP";
  }, []);

  return (
    <div className="list-page" data-testid="recap-list">
      <span className="brand">RECAPP</span>
      <h1 className="list-title">Recaps</h1>
      {loaded.state === "loading" && <p className="muted">Loading…</p>}
      {loaded.state === "missing" && <p className="muted">{loaded.message}</p>}
      {loaded.state === "ready" && loaded.data.length === 0 && (
        <>
          <p className="lead">No recaps yet.</p>
          <p className="muted">Run recapp start from an agent thread to prepare one.</p>
        </>
      )}
      {loaded.state === "ready" && loaded.data.length > 0 && (
        <ul className="recap-links">
          {loaded.data.map((recap) => (
            <li key={recap.id}>
              <a className="card recap-link" href={`/r/${recap.id}`} data-testid="recap-link">
                <span className="row">
                  <Chip label={RECAP_STATUS[recap.status] ?? RECAP_STATUS.preparing} />
                  <span className="strong">{recap.title ?? "Preparing a recap"}</span>
                </span>
                <span className="meta">
                  {recap.agent} · {recap.cwd} · {when(recap.createdAt)}
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
