import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { ChatView } from "../../../src/player/chat.js";
import type { ChatScene } from "../../../src/presentation.js";
import { keepFocus } from "./focus";
import { only } from "./Intro";
import "./chat.css";

const ANSWER_LEAD = 0.42;

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) return <code key={index}>{part.slice(1, -1)}</code>;
    return part;
  });
}

type Block = { kind: "heading" | "text"; text: string } | { kind: "item"; text: string; depth: number } | { kind: "table"; rows: string[][] };

export function answerBlocks(answer: string): Block[] {
  const blocks: Block[] = [];
  for (const line of answer.split("\n")) {
    const trimmed = line.trim();
    if (trimmed === "") continue;
    if (trimmed.startsWith("|")) {
      if (/^\|[\s|:-]+\|$/.test(trimmed)) continue;
      const cells = trimmed.replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
      const last = blocks[blocks.length - 1];
      if (last?.kind === "table") last.rows.push(cells);
      else blocks.push({ kind: "table", rows: [cells] });
      continue;
    }
    const item = /^(\s*)[-*]\s+(.*)$/.exec(line);
    if (item) {
      blocks.push({ kind: "item", text: item[2] ?? "", depth: (item[1] ?? "").length >= 2 ? 1 : 0 });
      continue;
    }
    if (/^#+\s/.test(trimmed) || (/^\*\*[^*]+\*\*$/.test(trimmed) && trimmed.length < 60)) {
      blocks.push({ kind: "heading", text: trimmed.replace(/^#+\s*/, "").replace(/^\*\*|\*\*$/g, "") });
      continue;
    }
    blocks.push({ kind: "text", text: trimmed });
  }
  return blocks;
}

function Answer({ text }: { text: string }) {
  return (
    <>
      {answerBlocks(text).map((block, index) => {
        if (block.kind === "heading") return <p key={index} className="chat-md-heading">{block.text}</p>;
        if (block.kind === "item") return <p key={index} className="chat-md-item" data-depth={block.depth || undefined}>{inline(block.text)}</p>;
        if (block.kind === "table") {
          return (
            <table key={index} className="chat-md-table">
              <tbody>
                {block.rows.map((row, at) => (
                  <tr key={at}>
                    {row.map((cell, column) => (at === 0 ? <th key={column}>{inline(cell)}</th> : <td key={column}>{inline(cell)}</td>))}
                  </tr>
                ))}
              </tbody>
            </table>
          );
        }
        return <p key={index} className="chat-md-text">{inline(block.text)}</p>;
      })}
    </>
  );
}

export function StageTag({ text }: { text: string }) {
  return (
    <div className="stage-tag" data-testid="stage-tag" aria-hidden="true">
      <span className="stage-tag-dot" />
      {text}
    </div>
  );
}

const ASK_TYPING_SHARE = 0.55;

export function AskedBubble({ text, share }: { text: string; share: number }) {
  const shown = text.slice(0, Math.ceil(text.length * Math.min(1, share / ASK_TYPING_SHARE)));
  return (
    <div className="asked" data-testid="asked">
      <span className="asked-who">You</span>
      <span className="asked-text">
        {shown}
        {shown.length < text.length && <span className="chat-caret" aria-hidden="true" />}
      </span>
    </div>
  );
}

export function ChangeCard({ text, agent }: { text: string; agent: string }) {
  return (
    <div className="change-note" data-testid="change-note" role="status">
      <span className="change-note-head">
        <span className="stage-tag-dot" aria-hidden="true" />
        Change sent to {agent}
      </span>
      <span className="change-note-text">{text}</span>
    </div>
  );
}

function toolParts(line: string): { name: string; rest: string } {
  const found = /^(\w+)\s*(.*)$/.exec(line);
  return found ? { name: found[1] ?? line, rest: found[2] ?? "" } : { name: line, rest: "" };
}

export function ChatIntro({ scene, view, onSkip, onRun }: { scene: ChatScene; view: ChatView; onSkip: () => void; onRun: () => void }) {
  const log = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const answer = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    const box = log.current;
    const inner = content.current;
    if (!box || !inner) return;
    const height = box.clientHeight;
    const full = inner.scrollHeight;
    const bottom = Math.max(0, full - height);
    let offset = bottom;
    const written = answer.current;
    if (view.answer && written && !view.commandSent) {
      const from = Math.min(bottom, Math.max(0, written.offsetTop - height * ANSWER_LEAD));
      const to = Math.max(from, Math.min(bottom, written.offsetTop + written.offsetHeight - height));
      offset = from + (to - from) * view.scroll;
    }
    inner.style.transform = `translateY(${-offset}px)`;
    const bar = thumb.current;
    if (bar) {
      const share = full > 0 ? Math.min(1, height / full) : 1;
      bar.style.height = `${share * 100}%`;
      bar.style.top = `${full > 0 ? (offset / full) * 100 : 0}%`;
      bar.parentElement?.toggleAttribute("data-shown", share < 1);
    }
  });

  const style = { "--chat-leave": view.leave } as CSSProperties;
  const terminal = scene.look === "terminal";
  const tools = scene.work.slice(0, view.tools);

  return (
    <div className="chat" data-testid="chat-intro" data-look={scene.look} data-leaving={view.leave > 0 || undefined} style={style}>
      <div className="chat-window">
        <header className="chat-head">
          {terminal && <span className="chat-dots" aria-hidden="true"><i /><i /><i /></span>}
          <span className="chat-agent">{scene.agent}</span>
          <span className="chat-project">{terminal ? `~/${scene.project}` : scene.project}</span>
        </header>
        <div className="chat-log" ref={log}>
          <div className="chat-content" ref={content}>
            {terminal && (
              <div className="chat-welcome">
                <span className="chat-spark" aria-hidden="true">✻</span> Welcome to <strong>{scene.agent}</strong>
                <span className="chat-welcome-cwd">cwd: ~/{scene.project}</span>
              </div>
            )}
            {view.requestSent && (
              <div className="chat-message chat-user" data-testid="chat-request">
                <p>{scene.request}</p>
              </div>
            )}
            {tools.length > 0 && (
              <div className="chat-tools" data-testid="chat-tools">
                {tools.map((line, index) => {
                  const { name, rest } = toolParts(line);
                  return (
                    <div key={index} className="chat-tool">
                      <span className="chat-bullet" aria-hidden="true" />
                      <span className="chat-tool-name">{name}</span>
                      {rest !== "" && <span className="chat-tool-rest">{rest}</span>}
                    </div>
                  );
                })}
              </div>
            )}
            {view.clock !== null && (
              <div className="chat-working" data-testid="chat-working">
                <span className="chat-spark chat-spin" aria-hidden="true">✻</span> Working… <span className="chat-clock">{view.clock}</span>
              </div>
            )}
            {view.worked && scene.worked !== "" && (
              <div className="chat-worked">
                <span className="chat-spark" aria-hidden="true">✻</span> {scene.worked}
              </div>
            )}
            {view.answer && (
              <div className="chat-message chat-answer" data-testid="chat-answer" ref={answer}>
                <Answer text={scene.answer} />
              </div>
            )}
            {view.commandSent && (
              <div className="chat-message chat-user chat-command" data-testid="chat-command">
                <p>{scene.command}</p>
              </div>
            )}
            {view.preparing !== null && (
              <div className="chat-preparing" data-testid="chat-preparing">
                <span className="chat-recapp">recapp</span>
                <span>{scene.preparing || "Preparing your recap"}</span>
                <span className="chat-progress" aria-hidden="true">
                  <span style={{ width: `${Math.round(view.preparing * 100)}%` }} />
                </span>
              </div>
            )}
          </div>
          <div className="chat-scrollbar" aria-hidden="true">
            <span ref={thumb} />
          </div>
        </div>
        <div className="chat-bottom">
          {view.menu && (
            <div className="chat-menu" data-testid="chat-menu">
              <span className="chat-menu-command">{scene.command}</span>
              <span className="chat-menu-hint">{scene.hint}</span>
            </div>
          )}
          <div className="chat-input" data-invite={view.invite || undefined} data-empty={view.draft === "" || undefined}>
            {terminal && <span className="chat-prompt" aria-hidden="true">&gt;</span>}
            <span className="chat-draft" data-testid="chat-draft">
              {view.draft === "" && !view.invite ? <span className="chat-placeholder">{terminal ? "" : `Reply to ${scene.agent}…`}</span> : view.draft}
              {view.invite && view.draft === "" && <span className="chat-ghost">{scene.command}</span>}
              <span className="chat-caret" aria-hidden="true" />
            </span>
            {view.invite && view.runAt !== null && (
              <button type="button" className="chat-run" data-testid="chat-run" onMouseDown={keepFocus} onClick={only(onRun)}>
                Run {scene.command}
              </button>
            )}
            {!terminal && !view.invite && (
              <span className="chat-send" aria-hidden="true">
                <svg viewBox="0 0 24 24">
                  <path d="M12 19V5M5 12l7-7 7 7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            )}
          </div>
        </div>
      </div>
      {view.skipTo !== null && (
        <button type="button" className="chat-skip" data-testid="chat-skip" onMouseDown={keepFocus} onClick={only(onSkip)}>
          Skip intro
        </button>
      )}
    </div>
  );
}
