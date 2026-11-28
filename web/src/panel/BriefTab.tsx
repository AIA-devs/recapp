import { useCallback } from "react";
import type { BriefItem, RecapView } from "../../../src/recap.js";
import { MomentLink } from "../ask/AnswerText";
import { useConversation } from "../ask/ConversationProvider";
import { Chip } from "../Chip";
import { clock, ITEM_STATUS, when } from "../format";
import { useShowControls } from "../player/ShowProvider";
import "./panel.css";

function momentOf(recap: RecapView, item: BriefItem): number | null {
  const points = recap.presentation?.points ?? [];
  const ranges = recap.timeline?.points ?? [];
  let start: number | null = null;
  let size = Number.POSITIVE_INFINITY;
  for (const [index, point] of points.entries()) {
    const range = ranges[index];
    if (!range || range.end <= range.start) continue;
    if (!point.relatesTo.some((message) => item.sourceMessages.includes(message))) continue;
    if (point.relatesTo.length < size) {
      start = range.start;
      size = point.relatesTo.length;
    }
  }
  return start;
}

function useSeek(): ((ms: number) => void) | null {
  const conversation = useConversation();
  const controls = useShowControls();
  const seekTo = conversation?.seek;
  const player = controls?.player;
  const seek = useCallback(
    (ms: number) => {
      if (seekTo) seekTo(ms);
      else player?.seek(ms);
    },
    [seekTo, player],
  );
  return seekTo || player ? seek : null;
}

function Quotes({ recap, item }: { recap: RecapView; item: BriefItem }) {
  const found = recap.requests.filter((request) => item.sourceMessages.includes(request.index));
  if (found.length === 0) return null;
  return (
    <details className="quotes">
      <summary>{found.length === 1 ? "What you wrote" : `What you wrote (${found.length})`}</summary>
      {found.map((request) => (
        <blockquote key={request.index}>{request.text}</blockquote>
      ))}
    </details>
  );
}

function Item({ recap, item, onSeek }: { recap: RecapView; item: BriefItem; onSeek: ((ms: number) => void) | null }) {
  const moment = onSeek ? momentOf(recap, item) : null;
  return (
    <li className="brief-item" data-testid="brief-item">
      <div className="brief-item-head">
        <Chip label={ITEM_STATUS[item.status] ?? ITEM_STATUS.not_verified} />
        {moment !== null && onSeek && (
          <MomentLink time={moment} onSeek={onSeek} className="time-link" testId="brief-moment" title={`Go to ${clock(moment)}, where the show covers this`}>
            {clock(moment)}
          </MomentLink>
        )}
      </div>
      <p className="brief-request">{item.request}</p>
      <p className="brief-result">{item.result}</p>
      {item.evidence !== "" && <p className="brief-evidence">{item.evidence}</p>}
      <Quotes recap={recap} item={item} />
    </li>
  );
}

function Run({ recap }: { recap: RecapView }) {
  const brief = recap.brief;
  if (!brief) return null;
  const { run } = brief;
  if (run.kind === "none") return <p className="brief-note">{run.notes || "There is nothing to run."}</p>;
  const product = recap.product;
  const lines = [
    { key: "start", value: [run.install, run.start].filter((part) => part !== "").join(" && ") },
    { key: "open", value: run.url === "" ? "" : `open ${run.url}` },
  ].filter((line) => line.value !== "");
  return (
    <div className="brief-run">
      {lines.length > 0 && (
        <div className="brief-run-box">
          {lines.map((line) => (
            <p key={line.key} className={line.key === "open" ? "brief-run-line run-url" : "brief-run-line"}>
              {line.value}
            </p>
          ))}
        </div>
      )}
      {run.notes !== "" && <p className="brief-note">{run.notes}</p>}
      {run.portEnv !== "" && <p className="brief-aside">The port is set with {run.portEnv}.</p>}
      {product && product.port !== null && (
        <p className="brief-aside">
          To record the show, RECAPP set {product.portEnv} to a free port and started the product at {product.url}.
        </p>
      )}
      {product && product.port === null && <p className="brief-aside">To record the show, RECAPP started the product at {product.url}.</p>}
    </div>
  );
}

export function BriefTab({ recap }: { recap: RecapView }) {
  const seek = useSeek();
  const brief = recap.brief;
  if (!brief) {
    return (
      <div className="brief" data-testid="brief">
        <p className="brief-empty">The brief appears here once it is written.</p>
      </div>
    );
  }
  return (
    <div className="brief" data-testid="brief">
      <div className="brief-intro">
        {brief.title !== "" && <h2 className="brief-title">{brief.title}</h2>}
        <p className="brief-summary">{brief.summary}</p>
      </div>

      <section className="brief-section">
        <h3 className="label">What you asked and what you got</h3>
        <ul className="brief-items">
          {brief.items.map((item, index) => (
            <Item key={index} recap={recap} item={item} onSeek={seek} />
          ))}
        </ul>
      </section>

      {brief.decisions.length > 0 && (
        <section className="brief-section">
          <h3 className="label">Decided without you</h3>
          <ul className="brief-notes">
            {brief.decisions.map((entry, index) => (
              <li key={index} className="brief-paragraph" data-testid="brief-decision">
                {entry.reason === "" ? entry.decision : `${entry.decision} ${entry.reason}`}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="brief-section">
        <h3 className="label">How to run</h3>
        <Run recap={recap} />
      </section>

      {brief.questions.length > 0 && (
        <section className="brief-section">
          <h3 className="label">You may want to ask</h3>
          <ul className="brief-notes">
            {brief.questions.map((entry, index) => (
              <li key={index} className="brief-entry" data-testid="brief-question">
                <p className="brief-entry-main">{entry.question}</p>
                {entry.answer !== "" && <p className="brief-entry-more">{entry.answer}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {brief.risks.length > 0 && (
        <section className="brief-section">
          <h3 className="label">Risks</h3>
          <ul className="brief-notes">
            {brief.risks.map((risk, index) => (
              <li key={index} className="brief-paragraph" data-testid="brief-risk">
                {risk}
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="brief-meta">
        {recap.session.agent} · {recap.session.cwd} · {when(recap.createdAt)}
      </p>
    </div>
  );
}
