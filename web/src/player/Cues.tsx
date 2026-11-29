import { useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { changeAt, chipAt, questionAt, rolesAt, type RolePick } from "../../../src/player/cues.js";
import type { Intro, IntroStart } from "../../../src/player/intro.js";
import type { Point, Role } from "../../../src/presentation.js";
import { keepFocus } from "./focus";
import { only } from "./Intro";
import "./cues.css";

export function StageCues({ beats, beatIndex, hidden }: { beats: Point["beats"] | undefined; beatIndex: number; hidden: boolean }) {
  if (hidden) return null;
  const chip = chipAt(beats, beatIndex);
  const question = questionAt(beats, beatIndex);
  const change = changeAt(beats, beatIndex);
  return (
    <>
      {change && <ChangeCard text={change.text} step={change.step} />}
      {chip && (
        <div className="stage-chip" data-testid="stage-chip" key={chip}>
          <span className="stage-chip-dot" aria-hidden="true" />
          {chip}
        </div>
      )}
      {question && (
        <div className="stage-question" data-testid="stage-question" key={question.text}>
          <span className="stage-question-who">{question.asker}</span>
          <span className="stage-question-text">{question.text}</span>
        </div>
      )}
    </>
  );
}

const CHANGE_STEPS = ["In your list of changes", "Sent to Claude Code, the agent that built it", "A new recap comes when it's done"];

function ChangeCard({ text, step }: { text: string; step: number }) {
  return (
    <div className="stage-change" data-testid="stage-change" data-step={step}>
      <span className="stage-change-title">Changes</span>
      <span className="stage-change-text">{text}</span>
      <ol className="stage-change-steps">
        {CHANGE_STEPS.map((label, index) => (
          <li key={label} data-done={index < step || undefined} data-current={index === step - 1 || undefined}>
            {label}
          </li>
        ))}
      </ol>
    </div>
  );
}

export function TypeQuestion({ onType }: { onType: (() => void) | null }) {
  if (!onType) return null;
  return (
    <button type="button" className="type-instead" data-testid="type-instead" onClick={onType}>
      Type a question
    </button>
  );
}

function openRole(demo: string): void {
  const next = new URL(window.location.href);
  next.pathname = `/r/${encodeURIComponent(demo)}`;
  next.searchParams.delete("t");
  next.searchParams.set("autoplay", "1");
  window.location.replace(next.toString());
}

export function useRolePick(points: readonly Pick<Point, "roles">[], intro: Pick<Intro, "start"> | null, time: number, start: IntroStart, play: () => void): { pick: RolePick | null; choose: (role: Role) => void } {
  const [picked, setPicked] = useState(false);
  const pick = picked ? null : rolesAt(points, intro, time, start);
  const choose = (role: Role) => {
    setPicked(true);
    if (role.demo !== null) openRole(role.demo);
    else play();
  };
  return { pick, choose };
}

export function RolePicker({ pick, onRole }: { pick: RolePick | null; onRole: (role: Role) => void }) {
  if (!pick) return null;
  return createPortal(
    <div className="intro-roles" data-testid="intro-roles" role="group" aria-label="Who's watching?">
      <span className="intro-roles-ask">Who's watching?</span>
      <div className="intro-roles-list">
        {pick.roles.map((role) => (
          <button
            key={role.label}
            type="button"
            className="intro-role"
            data-testid="intro-role"
            data-default={role.demo === null || undefined}
            style={role.demo === null ? ({ "--pick": pick.share } as CSSProperties) : undefined}
            onMouseDown={keepFocus}
            onClick={only(() => onRole(role))}
          >
            <span>{role.label}</span>
          </button>
        ))}
      </div>
    </div>,
    document.body,
  );
}
