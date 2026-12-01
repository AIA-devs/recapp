import { NEW_AGENT_ID } from "../agents/agent-names.js";
import type { LocalAgent } from "../agents/types.js";
import { cleanBrief, cleanReason, originOf, type PlannedRoute } from "./handoff.js";
import { noted, tagSafe, writtenIn, type PromptChange, type PromptRecap } from "./prompt.js";
import { cleanText } from "./text.js";
import { instructionReminder } from "../pipeline/instruction.js";

export const PLAN_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["routes"],
  properties: {
    routes: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["number", "agent", "reason", "brief"],
        properties: {
          number: { type: "integer" },
          agent: { type: "string" },
          reason: { type: "string" },
          brief: { type: "string" },
        },
      },
    },
  },
} as const;

export const THREAD_HANDLE = "thread";

export function handles(agents: readonly LocalAgent[]): Map<string, LocalAgent> {
  const found = new Map<string, LocalAgent>();
  let next = 2;
  for (const agent of agents) {
    if (agent.origin) found.set(THREAD_HANDLE, agent);
    else if (agent.id === NEW_AGENT_ID) found.set(NEW_AGENT_ID, agent);
    else found.set(`agent-${next++}`, agent);
  }
  return found;
}

function quoted(texts: string[]): string {
  return texts.length === 0 ? "none that RECAPP could read" : texts.map((text) => `"${tagSafe(text)}"`).join("; ");
}

function described(handle: string, agent: LocalAgent): string {
  const where = agent.where ? `, in ${agent.where}` : "";
  const holds = agent.holds ? " It holds messages from RECAPP until the person approves them there." : "";
  if (agent.id === NEW_AGENT_ID) return `- "${handle}": a new agent that RECAPP starts in this project for the change. It knows nothing of this thread or of the other agents.`;
  if (agent.origin) {
    const state = agent.kind === "running" ? `running now (${agent.status})${where}. It gets the change as a message in this thread` : "not running now, so RECAPP continues it in place to carry the change out";
    return `- "${handle}": this thread, the one the recap is about, ${state}.${holds}`;
  }
  return `- "${handle}": another Claude Code session on this machine, named "${tagSafe(agent.name)}", running now (${agent.status})${where}. Its first requests: ${quoted(agent.requests)}.${holds}`;
}

export function planPrompt(recap: PromptRecap, agents: readonly LocalAgent[], changes: readonly PromptChange[]): string {
  const known = [...handles(agents)];
  const choosable = known.filter(([, agent]) => agent.problem === null);
  const blocked = known.filter(([, agent]) => agent.problem !== null);
  const which = writtenIn(recap, changes);
  const list = changes
    .map((change, index) => `Change ${index + 1}, noted ${noted(recap, change.at)}:\n<request number="${index + 1}">\n${tagSafe(cleanText(change.text))}\n</request>`)
    .join("\n\n");
  return [
    `The person watching this recap reviewed their list of change requests and is about to send it. Each change goes to a coding agent on this machine that carries it out. Choose, for each change, the agent that has the context for it. Do not change anything, and do not carry out any change yourself.`,
    `The agents you can choose:\n${choosable.map(([handle, agent]) => described(handle, agent)).join("\n")}`,
    ...(blocked.length === 0 ? [] : [`Agents RECAPP cannot send to, which you must not choose:\n${blocked.map(([handle, agent]) => `- "${handle}" ("${tagSafe(agent.name)}"): ${agent.problem}`).join("\n")}`]),
    `The changes:\n\n${list}`,
    ...(instructionReminder(recap.scope) === "" ? [] : [`${instructionReminder(recap.scope)}\n\nKeep to it where it bears on who should carry a change out and what they need to know.`]),
    `How to choose:
- Give a change to "${THREAD_HANDLE}" when it changes or builds on the work this thread did. That is the usual choice.
- Give it to another running agent only when its requests show that it works on the part of the project the change is about, and this thread does not.
- Give it to "${NEW_AGENT_ID}" when the change is about something that neither this thread nor the other agents worked on.
- "agent" is the name in quotes from the list above, such as "${THREAD_HANDLE}".
- "reason": one short sentence for the person, saying why this agent gets the change. Write it ${which}, even if standing instructions ask for another language.
- "brief": what an agent that has not seen this thread needs to know to carry the change out: what this thread built that the change touches, where that code is, and what to watch out for. A few plain sentences, ${which}. Write it for every change, also for one you give to "${THREAD_HANDLE}": the person may move the change to another agent. "${THREAD_HANDLE}" itself does not get it.
Give one entry for each change, by its number from 1 to ${changes.length}.`,
  ].join("\n\n");
}

export function fallbackRoutes(agents: readonly LocalAgent[], ids: readonly string[]): PlannedRoute[] {
  const origin = originOf(agents);
  return ids.map((id) => ({ id, agent: origin?.id ?? NEW_AGENT_ID, reason: "", brief: "" }));
}

export function readPlan(data: unknown, agents: readonly LocalAgent[], ids: readonly string[]): PlannedRoute[] {
  const routes = fallbackRoutes(agents, ids);
  const known = handles(agents);
  const raw = (typeof data === "object" && data !== null ? data : {}) as { routes?: unknown };
  const taken = new Set<number>();
  for (const entry of Array.isArray(raw.routes) ? raw.routes : []) {
    const { number, agent, reason, brief } = (typeof entry === "object" && entry !== null ? entry : {}) as Record<string, unknown>;
    if (typeof number !== "number" || !Number.isInteger(number) || number < 1 || number > ids.length || taken.has(number)) continue;
    if (typeof agent !== "string" || typeof reason !== "string" || typeof brief !== "string") continue;
    const chosen = known.get(agent.trim());
    if (!chosen || chosen.problem !== null) continue;
    taken.add(number);
    routes[number - 1] = { id: ids[number - 1] as string, agent: chosen.id, reason: cleanReason(reason), brief: cleanBrief(brief) };
  }
  return routes;
}
