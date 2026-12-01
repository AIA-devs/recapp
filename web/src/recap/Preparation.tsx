import { useEffect, useState } from "react";
import { scopeLabel, type RecapView, type StageState } from "../../../src/recap.js";
import { NOT_RUN, STAGE_STATUS, clock, runningFor, stageName, stagesLabel, took } from "../format";
import { Icon } from "../Icon";
import { Sphere } from "../Sphere";
import { ItemChoice, waitsForChoice } from "./ItemChoice";
import "./preparation.css";

function useNow(ticking: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ticking]);
  return now;
}

function lastIndex(stages: StageState[], status: StageState["status"]): number {
  return stages.reduce((found, stage, index) => (stage.status === status ? index : found), -1);
}

function progress(recap: RecapView, now: number): string {
  const total = recap.stages.length;
  if (recap.status === "failed") {
    const failed = recap.stages.findIndex((stage) => stage.status === "failed");
    return `Stopped at stage ${(failed === -1 ? lastIndex(recap.stages, "done") : failed) + 1} of ${total}`;
  }
  const running = recap.stages.flatMap((stage, index) => (stage.status === "running" ? [index + 1] : []));
  const current = running.length > 0 ? running : [Math.max(1, lastIndex(recap.stages, "done") + 1)];
  return `${stagesLabel(current)} of ${total} · ${clock(now - Date.parse(recap.createdAt))}`;
}

function StageRow({ stage, failed, now }: { stage: StageState; failed: boolean; now: number }) {
  const label = failed && stage.status === "pending" ? NOT_RUN : (STAGE_STATUS[stage.status] ?? STAGE_STATUS.pending);
  const duration = took(stage.startedAt, stage.finishedAt);
  const running = stage.status === "running" ? runningFor(stage.startedAt, now) : null;
  const note = stage.error === null && stage.note !== null && stage.note !== "" ? stage.note : null;
  return (
    <li className="prep-stage" data-testid="stage-row" data-status={stage.status} data-tone={label.tone}>
      <span className="prep-dot" aria-hidden="true" />
      <div className="prep-stage-body">
        <span className="prep-stage-name">{stageName(stage.name)}</span>
        {stage.error !== null && (
          <p className="prep-stage-error" data-testid="stage-error">
            {stage.error}
          </p>
        )}
        {note !== null && <p className="prep-stage-note">{note}</p>}
      </div>
      <span className="prep-stage-state">
        {label.text}
        {stage.status === "done" && duration ? ` in ${duration}` : ""}
        {running ? ` for ${running}` : ""}
      </span>
    </li>
  );
}

export function Preparation({ recap, compact = false }: { recap: RecapView; compact?: boolean }) {
  const failed = recap.status === "failed";
  const focus = scopeLabel(recap.scope);
  const now = useNow(recap.status === "preparing" || recap.stages.some((stage) => stage.status === "running"));
  const stages = (
    <ol className="prep-stages">
      {recap.stages.map((stage) => (
        <StageRow key={stage.name} stage={stage} failed={failed} now={now} />
      ))}
    </ol>
  );

  if (compact) {
    return (
      <section className="prep" data-testid="preparation" data-status={recap.status} data-compact>
        {stages}
      </section>
    );
  }

  return (
    <section className="prep" data-testid="preparation" data-status={recap.status}>
      <div className="prep-column">
        <Sphere size={240} span={215} pitch={10} dot={5.5} mood={failed ? "idle" : "preparing"} className="prep-sphere" />
        <p className="prep-progress">{progress(recap, now)}</p>
        <div className="prep-card">
          <div className="prep-head">
            <h2 className="prep-title">{failed ? "The recapp could not be prepared" : "Preparing the recapp"}</h2>
            <p className="prep-lead">{failed ? "A stage failed. Its error is below." : "The show starts playing here as soon as its first part is ready, while the rest is prepared. This page follows along by itself."}</p>
            {focus !== null && (
              <p className="prep-focus" data-testid="recap-focus">
                {focus}
              </p>
            )}
          </div>
          {waitsForChoice(recap) && <ItemChoice key={recap.choice?.until} recap={recap} now={now} />}
          {stages}
          {!failed && (
            <div className="prep-foot">
              <span className="prep-muted">
                <Icon name="mic-off-small" />
                Muted
              </span>
              <span className="prep-foot-text">You can ask once the show is ready.</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
