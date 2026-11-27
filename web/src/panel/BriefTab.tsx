import type { BriefItem, RecapView } from "../../../src/recap.js";
import { Chip } from "../Chip";
import { ITEM_STATUS, when } from "../format";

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

function Run({ recap }: { recap: RecapView }) {
  const brief = recap.brief;
  if (!brief) return null;
  const { run } = brief;
  if (run.kind === "none") return <div className="card">{run.notes || "There is nothing to run."}</div>;
  const product = recap.product;
  return (
    <div className="card">
      {run.install !== "" && (
        <>
          <div className="label">Install</div>
          <pre>{run.install}</pre>
        </>
      )}
      {run.start !== "" && (
        <>
          <div className="label">Start</div>
          <pre>{run.start}</pre>
        </>
      )}
      {run.url !== "" && <p className="run-url">{run.url}</p>}
      {run.portEnv !== "" && <p className="muted">The port is set with {run.portEnv}.</p>}
      {product && product.port !== null && (
        <p className="muted">
          To record the show, RECAPP set {product.portEnv} to a free port and started the product at {product.url}.
        </p>
      )}
      {product && product.port === null && <p className="muted">To record the show, RECAPP started the product at {product.url}.</p>}
      {run.notes !== "" && <p className="muted">{run.notes}</p>}
    </div>
  );
}

export function BriefTab({ recap }: { recap: RecapView }) {
  const brief = recap.brief;
  if (!brief) {
    return (
      <div className="brief" data-testid="brief">
        <p className="muted">The brief appears here once it is written.</p>
      </div>
    );
  }
  return (
    <div className="brief" data-testid="brief">
      <p className="lead">{brief.summary}</p>

      <h2>What you asked and what you got</h2>
      <ul className="cards">
        {brief.items.map((item, index) => (
          <li key={index} className="card" data-testid="brief-item">
            <div className="row">
              <Chip label={ITEM_STATUS[item.status] ?? ITEM_STATUS.not_verified} />
              <span className="strong">{item.request}</span>
            </div>
            <p>{item.result}</p>
            <p className="muted">Checked: {item.evidence}</p>
            <Quotes recap={recap} item={item} />
          </li>
        ))}
      </ul>

      {brief.decisions.length > 0 && (
        <>
          <h2>Decided without asking you</h2>
          <ul className="cards">
            {brief.decisions.map((entry, index) => (
              <li key={index} className="card" data-testid="brief-decision">
                <div className="strong">{entry.decision}</div>
                <p className="muted">{entry.reason}</p>
              </li>
            ))}
          </ul>
        </>
      )}

      <h2>How to run it</h2>
      <Run recap={recap} />

      {brief.questions.length > 0 && (
        <>
          <h2>You may want to ask</h2>
          <ul className="cards">
            {brief.questions.map((entry, index) => (
              <li key={index} className="card" data-testid="brief-question">
                <div className="strong">{entry.question}</div>
                <p>{entry.answer}</p>
              </li>
            ))}
          </ul>
        </>
      )}

      {brief.risks.length > 0 && (
        <>
          <h2>Risks</h2>
          <ul className="card risks">
            {brief.risks.map((risk, index) => (
              <li key={index} data-testid="brief-risk">
                {risk}
              </li>
            ))}
          </ul>
        </>
      )}

      <p className="meta">
        {recap.session.agent} · {recap.session.cwd} · {when(recap.createdAt)}
      </p>
    </div>
  );
}
