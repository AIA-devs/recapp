export type StreamEvent =
  | { type: "text"; delta: string }
  | { type: "tool"; name: string }
  | { type: "result"; text: string; isError: boolean; sessionId: string | null };

const BLOCK_SEPARATOR = "\n\n";

interface Line {
  type?: unknown;
  parent_tool_use_id?: unknown;
  event?: {
    type?: unknown;
    content_block?: { type?: unknown; name?: unknown };
    delta?: { type?: unknown; text?: unknown };
  };
  result?: unknown;
  is_error?: unknown;
  session_id?: unknown;
}

export class ClaudeStreamParser {
  private wrote = false;
  private separate = false;

  line(raw: string): StreamEvent[] {
    const trimmed = raw.trim();
    if (!trimmed.startsWith("{")) return [];
    let line: Line;
    try {
      line = JSON.parse(trimmed) as Line;
    } catch {
      return [];
    }
    if (line.type === "result") {
      return [
        {
          type: "result",
          text: typeof line.result === "string" ? line.result : "",
          isError: line.is_error === true,
          sessionId: typeof line.session_id === "string" ? line.session_id : null,
        },
      ];
    }
    if (line.type !== "stream_event" || (line.parent_tool_use_id !== null && line.parent_tool_use_id !== undefined)) return [];
    const event = line.event;
    if (event?.type === "content_block_start") {
      const block = event.content_block;
      if (block?.type === "text") this.separate = this.wrote;
      if (block?.type === "tool_use" && typeof block.name === "string") return [{ type: "tool", name: block.name }];
      return [];
    }
    if (event?.type === "content_block_delta" && event.delta?.type === "text_delta" && typeof event.delta.text === "string") {
      let delta = event.delta.text;
      if (delta === "") return [];
      if (this.separate) {
        delta = BLOCK_SEPARATOR + delta.trimStart();
        this.separate = false;
      }
      this.wrote = true;
      return [{ type: "text", delta }];
    }
    return [];
  }
}
