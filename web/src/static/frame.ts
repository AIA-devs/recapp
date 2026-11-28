import type { FrameCommand, LiveFrame } from "../../../src/landing/static/page.js";
import type { EmbeddedFrame } from "../live/embedded";

const STAGE_LIMIT_MS = 40_000;

type Connect = (frame: LiveFrame) => () => void;

let connect: Connect | null = null;

export function offerFrame(connector: Connect): void {
  connect = connector;
}

function onStage(embed: EmbeddedFrame): Promise<void> {
  const shown = () => {
    const state = embed.getState();
    return state.control && state.frame === "ready";
  };
  if (shown()) return Promise.resolve();
  return new Promise((resolve, reject) => {
    let stop = () => {};
    const finish = (error: Error | null) => {
      stop();
      clearTimeout(timer);
      if (error) reject(error);
      else resolve();
    };
    const timer = setTimeout(() => finish(new Error(`The live page was not on the stage within ${Math.round(STAGE_LIMIT_MS / 1000)} s`)), STAGE_LIMIT_MS);
    const check = () => {
      const state = embed.getState();
      if (shown()) finish(null);
      else if (!state.control && !state.waiting && state.ended !== null) finish(new Error(`The live page could not be put on the stage: ${state.ended}`));
    };
    stop = embed.subscribe(check);
    embed.takeControl();
    check();
  });
}

export function joinFrame(embed: EmbeddedFrame): () => void {
  if (!connect) return () => {};
  return connect({
    usable: () => embed.usable,
    run: async (command: FrameCommand) => {
      await onStage(embed);
      return embed.runCopy({ type: "page", id: 0, ...command });
    },
  });
}
