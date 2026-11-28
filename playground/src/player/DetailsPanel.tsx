import { useState } from "react";
import { formatSeconds } from "../data/address";
import type { EntryCheck } from "../data/check";
import { caseById, type GeneratedCase, type Plan } from "../data/generated";
import type { SceneEntry } from "../data/scenes";
import { stepsOf, summaryOf } from "../data/visual";
import type { LibraryAction, LibrarySelection } from "../product/library";
import type { Transport } from "./transport";
import { useClock } from "./useTransport";

type Tab = "step" | "scene" | "plan";

function ActionRows({ transport, actions, run, action, onAction }: { transport: Transport; actions: readonly LibraryAction[]; run: number; action: string | null; onAction: (id: string | null) => void }) {
  const time = useClock(transport);
  const span = Math.max(run, 1);
  if (actions.length === 0) return <p className="muted">This step has no actions: nothing moves.</p>;
  return (
    <ol className="actions" data-testid="actions">
      {actions.map((item) => {
        const end = item.start + item.duration;
        const running = time >= item.start && time < end;
        return (
          <li key={item.id}>
            <button
              type="button"
              className="action"
              data-running={running || undefined}
              aria-pressed={action === item.id}
              title={`${item.kind} on ${item.targets.join(", ") || "the picture"}: from ${formatSeconds(item.start)} for ${formatSeconds(item.duration)}. Click to stop in the middle of it.`}
              onClick={() => {
                transport.seek(item.start + item.duration / 2);
                onAction(action === item.id ? null : item.id);
              }}
            >
              <span className="action-id">{item.id}</span>
              <span className="action-lane">
                <span className="action-bar" style={{ left: `${String((item.start / span) * 100)}%`, width: `${String(Math.max((item.duration / span) * 100, 1.5))}%` }} />
                <span className="action-head" style={{ left: `${String(Math.min(time / span, 1) * 100)}%` }} />
              </span>
              <span className="action-time">
                {formatSeconds(item.start)}–{formatSeconds(end)}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function StepTab({ entry, transport, step, action, onAction }: { entry: SceneEntry; transport: Transport | null; step: number; action: string | null; onAction: (id: string | null) => void }) {
  if (!transport) return <p className="muted">Nothing is drawn.</p>;
  const info = step >= 0 ? transport.steps[step] : undefined;
  const raw = step >= 0 ? stepsOf(entry.input)[step] : undefined;
  if (!info) return <p className="muted">Before the first step: every object as the scene defines it, with no step applied. Press play.</p>;
  return (
    <>
      <p className="panel-kicker">
        Step {step + 1} of {transport.steps.length}
        {info.part ? ` · ${info.part}` : ""} · run {formatSeconds(info.minMs)} · API index {step}
      </p>
      {info.title && <p className="strong">{info.title}</p>}
      <h3>What moves, and when</h3>
      <ActionRows transport={transport} actions={info.actions} run={info.minMs} action={action} onAction={onAction} />
      <h3>The step as written</h3>
      <pre className="json">{JSON.stringify(raw, null, 2)}</pre>
    </>
  );
}

function Issues({ title, items }: { title: string; items: readonly { path: string; message: string; hint?: string }[] }) {
  if (items.length === 0) return null;
  return (
    <>
      <h3>
        {title} ({items.length})
      </h3>
      <ul className="issues">
        {items.map((issue, index) => (
          <li key={index}>
            <code>{issue.path || "(root)"}</code> {issue.message} {issue.hint}
          </li>
        ))}
      </ul>
    </>
  );
}

function SceneTab({ entry, check, selected }: { entry: SceneEntry; check: EntryCheck | null; selected: LibrarySelection | null }) {
  const [open, setOpen] = useState(false);
  const summary = summaryOf(entry.input);
  return (
    <>
      <p className="panel-kicker">
        {entry.template} · {entry.stepCount} steps · {entry.group}
      </p>
      <p className="strong">{entry.title}</p>
      {summary && <p>{summary}</p>}
      {entry.note && <p>{entry.note}</p>}
      <dl className="facts">
        <dt>Address</dt>
        <dd>
          <code>{entry.id}</code>
        </dd>
        <dt>File</dt>
        <dd>
          <code>{entry.source}</code>
        </dd>
        <dt>Drawn with</dt>
        <dd>{check ? (check.embed === "mount" ? "mount(container, visual, { theme, fullLength: true }), as the product does" : check.embed === "createViz" ? "createViz" : "nothing") : "…"}</dd>
      </dl>
      {check?.reason && <p className="notice">{check.reason}</p>}
      {selected && (
        <p className="notice">
          Selected: {selected.label} ({selected.type})
        </p>
      )}
      {check && <Issues title="Errors" items={check.issues} />}
      {check && <Issues title="Warnings of the validator" items={check.warnings} />}
      <h3>
        <button type="button" className="ghost" onClick={() => setOpen(!open)}>
          {open ? "Hide" : "Show"} the whole scene as JSON
        </button>
      </h3>
      {open && <pre className="json">{JSON.stringify(entry.input, null, 2)}</pre>}
    </>
  );
}

function List({ title, items }: { title: string; items: readonly string[] }) {
  if (items.length === 0) return null;
  return (
    <>
      <h3>{title}</h3>
      <ol className="plan-list">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ol>
    </>
  );
}

function PlanTab({ found, plan }: { found: GeneratedCase; plan: Plan | null }) {
  return (
    <>
      <p className="panel-kicker">Case {found.id}</p>
      <h3>What the person asked</h3>
      <p className="asked">{found.asked}</p>
      {plan && (
        <>
          <h3>The model's plan for this visual</h3>
          <p className="strong">{plan.question}</p>
          <p>{plan.purpose}</p>
          <List title="Must show" items={plan.mustShow} />
          <List title="Beats" items={plan.beats} />
          <List title="Objects" items={plan.objects} />
        </>
      )}
      <h3>What was done, as the agent reported</h3>
      <p className="done">{found.done}</p>
      <dl className="facts">
        <dt>Repository</dt>
        <dd>
          <a href={found.repository} target="_blank" rel="noreferrer">
            {found.repository.replace("https://github.com/", "")}
          </a>
        </dd>
        <dt>Change</dt>
        <dd>{found.change}</dd>
        <dt>Run</dt>
        <dd>
          <code>{found.run}</code>
        </dd>
      </dl>
      <h3>Files changed ({found.files.length})</h3>
      <ul className="files">
        {found.files.map((file) => (
          <li key={file.path}>
            <code>{file.path}</code> <span className="muted">{file.status} +{file.additions} −{file.deletions}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

export function DetailsPanel({ entry, check, transport, step, action, selected, onAction }: { entry: SceneEntry; check: EntryCheck | null; transport: Transport | null; step: number; action: string | null; selected: LibrarySelection | null; onAction: (id: string | null) => void }) {
  const found = caseById(entry.caseId);
  const plan = found?.plans.find((item) => entry.id.endsWith(`/${item.id}`)) ?? null;
  const [tab, setTab] = useState<Tab>(found ? "plan" : "step");
  const shown: Tab = tab === "plan" && !found ? "step" : tab;
  const tabs: { id: Tab; label: string }[] = [...(found ? [{ id: "plan" as const, label: "Request and plan" }] : []), { id: "step", label: "Step" }, { id: "scene", label: "Scene" }];
  return (
    <aside className="side-panel" data-testid="panel" aria-label="Details">
      <div className="tabs" role="tablist">
        {tabs.map((item) => (
          <button key={item.id} type="button" role="tab" className="tab" aria-selected={shown === item.id} onClick={() => setTab(item.id)}>
            {item.label}
          </button>
        ))}
      </div>
      <div className="tab-panel" role="tabpanel">
        {shown === "step" && <StepTab entry={entry} transport={transport} step={step} action={action} onAction={onAction} />}
        {shown === "scene" && <SceneTab entry={entry} check={check} selected={selected} />}
        {shown === "plan" && found && <PlanTab found={found} plan={plan} />}
      </div>
    </aside>
  );
}
