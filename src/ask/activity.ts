import { TOOL_SERVER } from "./tools.js";
import type { ActivityKind } from "./types.js";

const OWN = `mcp__${TOOL_SERVER}__`;
const READING = new Set(["Read", "Glob", "Grep", "LS", "Bash", "BashOutput", "NotebookRead"]);

export function activityOf(tool: string): ActivityKind {
  if (tool.startsWith(OWN)) {
    const name = tool.slice(OWN.length);
    if (name === "record_change") return "change";
    if (name === "look_at_page" || name === "act_on_page") return "page";
    if (name === "point_at_visual") return "visual";
    return "thinking";
  }
  return READING.has(tool) ? "code" : "thinking";
}
