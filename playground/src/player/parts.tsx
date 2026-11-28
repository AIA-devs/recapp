import type { ReactNode } from "react";
import type { LibraryStep } from "../product/library";
import { formatSeconds } from "../data/address";
import { RATES } from "../state/viewParams";
import { Segmented } from "../ui/Segmented";
import { BackIcon, NextIcon, PauseIcon, PlayIcon, ReplayIcon, StartIcon } from "../ui/icons";
import type { Transport } from "./transport";
import { useClock } from "./useTransport";

export const TAIL_MS = 2000;

export function StepStrip({ transport, steps, step }: { transport: Transport | null; steps: readonly LibraryStep[]; step: number }) {
  return (
    <ol className="step-strip" data-testid="steps" aria-label="Steps">
      <li>
        <button type="button" className="step-chip" aria-current={step === -1} disabled={!transport} onClick={() => transport?.settle(-1)} title="The picture before the first step">
          Before
        </button>
      </li>
      {steps.map((info) => (
        <li key={info.index}>
          {info.chapterStart && info.part && <span className="step-part">{info.part}</span>}
          <button type="button" className="step-chip" aria-current={step === info.index} disabled={!transport} onClick={() => transport?.playStep(info.index)} title={[info.title, info.say].filter(Boolean).join(" — ") || `Step ${String(info.index + 1)}`}>
            {info.index + 1}
          </button>
        </li>
      ))}
    </ol>
  );
}

export function Scrubber({ transport, step }: { transport: Transport | null; step: number }) {
  const time = useClock(transport);
  const run = transport ? transport.runOf(step) : 0;
  const max = run + TAIL_MS;
  const shown = Math.min(time, max);
  const disabled = !transport || step < 0;
  return (
    <div className="scrubber" data-testid="scrubber">
      <div className="scrubber-track">
        <span className="scrubber-run" style={{ width: `${String((run / max) * 100)}%` }} />
        <span className="scrubber-fill" style={{ width: `${String((shown / max) * 100)}%` }} />
        <input type="range" min={0} max={max} step={10} value={shown} disabled={disabled} aria-label="Time inside the step" onChange={(event) => transport?.seek(Number(event.target.value))} />
      </div>
      <span className="scrubber-time" data-testid="clock" title="Time inside the step / length of the step's run">
        {disabled ? "—" : `${formatSeconds(time)} / ${formatSeconds(run)}`}
      </span>
    </div>
  );
}

export function Controls({ transport, step, playing, autoplay, rate, onAutoplay, onRate, children }: { transport: Transport | null; step: number; playing: boolean; autoplay: boolean; rate: number; onAutoplay: (value: boolean) => void; onRate: (value: number) => void; children?: ReactNode }) {
  const off = !transport;
  const last = transport ? transport.last : -1;
  return (
    <div className="controls" data-testid="controls">
      <button type="button" className="control" disabled={off || step < 0} onClick={() => transport?.settle(-1)} title="To the picture before the first step (Home)" aria-label="To the start">
        <StartIcon />
      </button>
      <button type="button" className="control" disabled={off || step < 0} onClick={() => transport?.back()} title="Step back: the previous step, settled (←)" aria-label="Step back">
        <BackIcon />
      </button>
      <button type="button" className="control control-play" disabled={off} onClick={() => transport?.toggle()} title={playing ? "Pause (Space)" : "Play (Space)"} aria-label={playing ? "Pause" : "Play"} data-testid="play">
        {playing ? <PauseIcon /> : <PlayIcon />}
      </button>
      <button type="button" className="control" disabled={off || step >= last} onClick={() => transport?.next()} title="Step forward: play the next step (→)" aria-label="Step forward">
        <NextIcon />
      </button>
      <button type="button" className="control" disabled={off || last < 0} onClick={() => transport?.replay()} title="Play this step again (R)" aria-label="Play this step again">
        <ReplayIcon />
      </button>
      <label className="check" title="After a step ends, go on to the next one">
        <input type="checkbox" checked={autoplay} onChange={(event) => onAutoplay(event.target.checked)} />
        Play on
      </label>
      <Segmented label="Speed" value={rate} choices={RATES.map((value) => ({ value, label: `${String(value)}×` }))} onChange={onRate} />
      <span className="spacer" />
      {children}
    </div>
  );
}
