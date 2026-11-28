import { ACT_ON_PAGE, actedText, beatFrom, failedText, LOOK_AT_PAGE, NOT_AVAILABLE, pageText } from "../../ask/page.js";
import { limitForCopy } from "../../embed/limits.js";
import type { Acted, Pace, Seen, Step } from "../../embed/protocol.js";
import { placeIn, productPlace } from "../../live-stage/embed.js";
import { ASK_RESULT_LIMIT, type PageCall, type ToolResult } from "./protocol.js";

export type FrameCommand = { command: "look" } | { command: "act"; step: Step; pace: Pace };

export interface LiveFrame {
  usable(): boolean;
  run(command: FrameCommand): Promise<object>;
}

export class StaticFrame {
  private frame: LiveFrame | null = null;

  connect(frame: LiveFrame): () => void {
    this.frame = frame;
    return () => {
      if (this.frame === frame) this.frame = null;
    };
  }

  current(): LiveFrame | null {
    return this.frame?.usable() ? this.frame : null;
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function limited(text: string): string {
  return text.length > ASK_RESULT_LIMIT ? `${text.slice(0, ASK_RESULT_LIMIT - 12)}\n(cut here)` : text;
}

export class PageTools {
  constructor(
    private readonly frame: LiveFrame | null,
    private readonly product: string,
    private readonly onAction: (text: string) => void,
  ) {}

  async call(call: PageCall): Promise<ToolResult> {
    const result = (content: string, error = false): ToolResult => ({ type: "tool_result", tool_use_id: call.id, content: limited(content), ...(error ? { is_error: true as const } : {}) });
    if (call.name !== LOOK_AT_PAGE && call.name !== ACT_ON_PAGE) return result(`There is no tool named ${call.name}.`, true);
    const frame = this.frame;
    if (!frame) return result(NOT_AVAILABLE, true);
    if (!isObject(call.input)) return result(JSON.stringify({ INVALID_JSON: JSON.stringify(call.input) }), true);
    try {
      if (call.name === LOOK_AT_PAGE) return result(await this.look(frame));
      const beat = beatFrom(call.input);
      const step: Step = { text: beat.text, action: beat.action, find: beat.find, role: beat.role, query: beat.query, value: beat.value };
      let acted: Acted;
      try {
        acted = (await frame.run({ command: "act", step, pace: "show" })) as Acted;
      } catch (error) {
        const page = await this.look(frame).catch(() => "");
        return result(failedText(beat.text, messageOf(error), page), true);
      }
      this.onAction(beat.text);
      const page = await this.look(frame).catch((error: unknown) => `The page could not be read afterwards: ${messageOf(error)}`);
      return result(actedText(beat.text, this.place(acted.url), null, page));
    } catch (error) {
      return result(messageOf(error), true);
    }
  }

  private async look(frame: LiveFrame): Promise<string> {
    const seen = (await frame.run({ command: "look" })) as Seen;
    return pageText({ url: this.place(seen.url), title: seen.title, aria: seen.aria, ...(seen.limit ? { note: limitForCopy(seen.limit, true) } : {}) });
  }

  private place(url: string): string {
    return productPlace(placeIn(url || "/"), this.product);
  }
}
