import { useEffect, useState } from "react";
import type { RecapView } from "../../../src/recap.js";
import { NOT_RUN, STAGE_STATUS, runningFor, stageName, took } from "../format";

function useNow(ticking: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ticking]);
  return now;
}

export function Preparation({ recap, compact = false }: { recap: RecapView; compact?: boolean }) {
  const failed = recap.status === "failed";
  const now = useNow(recap.stages.some((stage) => stage.status === "running"));
  return (
    <section className="preparation" data-testid="preparation" data-status={recap.status} data-compact={compact || undefined}>
      {!compact && (
        <>
          <h2 className="preparation-title">{failed ? "The recap could not be prepared" : "Preparing the recap"}</h2>
          <p className="muted">{failed ? "A stage failed. Its error is below." : "The show plays here as soon as it is ready. This page follows along by itself."}</p>
        </>
      )}
      <ol className="stages">
        {recap.stages.map((stage) => {
          const label = failed && stage.status === "pending" ? NOT_RUN : (STAGE_STATUS[stage.status] ?? STAGE_STATUS.pending);
          const duration = took(stage.startedAt, stage.finishedAt);
          const running = stage.status === "running" ? runningFor(stage.startedAt, now) : null;
          return (
            <li key={stage.name} className="stage-row" data-testid="stage-row" data-status={stage.status} data-tone={label.tone}>
              <span className="dot" aria-hidden="true" />
              <span className="stage-name">{stageName(stage.name)}</span>
              <span className="stage-state">
                {label.text}
                {stage.status === "done" && duration ? ` in ${duration}` : ""}
                {running ? ` for ${running}` : ""}
              </span>
              {stage.error !== null && (
                <p className="stage-error" data-testid="stage-error">
                  {stage.error}
                </p>
              )}
              {stage.error === null && stage.note !== null && stage.note !== "" && <p className="stage-note">{stage.note}</p>}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
