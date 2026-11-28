import { EDIT_CHANGE_TOOL, RECORD_CHANGE_TOOL, REMOVE_CHANGE_TOOL } from "../changes/tool.js";
import type { ActionName, Beat, FindBy } from "../presentation.js";
import { clock, parseClock } from "./context.js";
import type { LivePage } from "./live.js";
import type { Timeline } from "../presentation.js";
import type { Moment, PointingReport } from "./types.js";
import { pointingTime, type ShowVisual, type VisualElement } from "./visual.js";

export const TOOL_SERVER = "recapp";
export const NOT_AVAILABLE = "The live page is not available.";

const ARIA_LIMIT = 6000;
const ACTIONS: ActionName[] = ["goto", "click", "fill", "press", "select", "hover"];
const FINDS: FindBy[] = ["role", "label", "text", "placeholder", "css"];
const NEEDS_TARGET = new Set<ActionName>(["click", "fill", "select", "hover"]);
const UNKNOWN_PRODUCT = "http://product.invalid/";
export const MAX_POINTED = 6;
export const POINTER_TEXT_CHARS = 80;

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: object;
}

const text = { type: "string" } as const;

export const TOOLS: ToolDefinition[] = [
  {
    name: "look_at_page",
    description:
      "Look at the live page of the product as it is now: its address, its title and what it contains as an accessibility tree. Use it to find the exact names of elements before acting.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "act_on_page",
    description:
      'Do one action on the live page, the viewer sees it happen. The fields are the same as a "do" beat of the show. action "goto": value is the path to open, such as /signup. action "click", "fill", "select" or "hover": say how to find the element with find (prefer "role" with role such as button, link, textbox or checkbox and query as its visible name, then "label" or "placeholder" with query as that text, then "text", and "css" only when nothing else identifies it); value is what to type or which option to pick. action "press": value is the key, such as Enter. text is a few words describing the action for the viewer. Returns the page as it is after the action. Some things a script cannot do in the page: open a native list of options, a file dialog or the browser\'s calendar or colour picker, or make a menu appear that opens only under the real pointer. When an action runs into one of these, the result begins with "What the last action could not do"; tell the viewer what really happened and never say such a thing opened. The options of a list and the chosen one are in the tree; to pick an option use "select".',
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["action", "text"],
      properties: {
        action: { type: "string", enum: ACTIONS },
        find: { type: "string", enum: ["", ...FINDS] },
        role: text,
        query: text,
        value: text,
        text,
      },
    },
  },
  {
    name: "point_at_moment",
    description: "Move the viewer's player to a moment of the show, given as m:ss from the outline of the show, such as 1:05.",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["moment"],
      properties: { moment: { type: "string", pattern: "^\\d{1,3}:[0-5]\\d$" } },
    },
  },
  {
    name: "point_at_visual",
    description:
      'Point at one or more elements of an animated visual of the show on the viewer\'s screen: the picture zooms to them and a pointer appears on them. ids are the ids of the elements, taken from the lists of elements given with the question, never guessed. text is a few words shown at the pointer, in the language of the question; leave it out when the pointer alone is enough. point is the number of the point whose visual it is, needed only when it is not the visual of the point they asked at. When that visual is not on the screen, the viewer\'s player is brought to it; while it is on the screen, the player is not moved. A single element that can be entered, such as a node with parts inside, is opened instead, as the viewer\'s click opens it, so they see inside it; an element inside a node that is closed is pointed at once its node is opened. The result says what the viewer really sees.',
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["ids"],
      properties: {
        ids: { type: "array", items: text, minItems: 1, maxItems: MAX_POINTED },
        text,
        point: { type: "integer", minimum: 1 },
      },
    },
  },
  {
    name: "continue_show",
    description:
      "Let the show go on for the viewer once your short reply has been said: it goes back to the moment they left the show, out of any part of a diagram they went into, and plays from the start of that sentence. Use it when they want the show to go on rather than to ask something.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  RECORD_CHANGE_TOOL,
  EDIT_CHANGE_TOOL,
  REMOVE_CHANGE_TOOL,
];

export function allowedToolNames(): string[] {
  return TOOLS.map((tool) => `mcp__${TOOL_SERVER}__${tool.name}`);
}

export interface ToolResult {
  text: string;
  isError: boolean;
}

export interface TakenAction {
  text: string;
  picture: Buffer | null;
}

export interface PointedVisual {
  pointIndex: number;
  ids: string[];
  text: string;
  time: number | null;
  within?: string;
}

export type PointingOutcome = PointingReport | "no page" | "no answer" | "unconfirmed";

export interface ToolContext {
  live: LivePage | null;
  at: Moment;
  duration: number;
  productUrl: string | null;
  onAction(action: TakenAction): void | Promise<void>;
  onSeek(ms: number): void;
  visuals?: ShowVisual[];
  timeline?: Timeline | null;
  onPointVisual?(pointing: PointedVisual): Promise<PointingOutcome>;
  onGoOn?(): void;
  onRecordChange?(args: Record<string, unknown>): Promise<ToolResult>;
  onEditChange?(args: Record<string, unknown>): Promise<ToolResult>;
  onRemoveChange?(args: Record<string, unknown>): Promise<ToolResult>;
}

const NO_CHANGES = "Change requests cannot be noted right now.";
const NO_LIST = "Their list of changes cannot be changed right now.";

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function field(args: Record<string, unknown>, name: string): string {
  const value = args[name];
  if (value === undefined || value === null) return "";
  if (typeof value !== "string") throw new Error(`"${name}" must be a string`);
  return value;
}

export function productPath(value: string, productUrl: string | null): string {
  const base = new URL(productUrl && URL.canParse(productUrl) ? productUrl : UNKNOWN_PRODUCT);
  const refuse = () => new Error(`A "goto" opens a path on the product, such as /signup, and "${value}" leads away from it`);
  if (!value.startsWith("/")) throw refuse();
  let target: URL;
  try {
    target = new URL(value, base);
  } catch {
    throw refuse();
  }
  const path = `${target.pathname}${target.search}${target.hash}`;
  if (target.origin !== base.origin || !path.startsWith("/") || path.startsWith("//")) throw refuse();
  return path;
}

export function beatFrom(args: Record<string, unknown>, productUrl: string | null = null): Beat {
  const action = field(args, "action") as ActionName;
  if (!ACTIONS.includes(action)) throw new Error(`"action" must be one of ${ACTIONS.join(", ")}`);
  const find = field(args, "find") as FindBy | "";
  if (find !== "" && !FINDS.includes(find)) throw new Error(`"find" must be one of ${FINDS.join(", ")}`);
  const beat: Beat = {
    kind: "do",
    text: field(args, "text").trim(),
    action,
    find,
    role: field(args, "role"),
    query: field(args, "query"),
    value: field(args, "value"),
  };
  if (NEEDS_TARGET.has(action)) {
    if (find === "") throw new Error(`A "${action}" needs "find" to say how to find the element`);
    if (beat.query === "") throw new Error(`A "${action}" needs "query" to name the element`);
    if (find === "role" && beat.role === "") throw new Error('Finding by "role" needs "role", such as button');
  }
  if (action === "goto") beat.value = productPath(beat.value, productUrl);
  if (action === "press" && beat.value === "") throw new Error('A "press" needs the key in "value", such as Enter');
  if (beat.text === "") beat.text = [action, beat.query || beat.value].filter(Boolean).join(" ");
  return beat;
}

function pageText(page: { url: string; title: string; aria: string; note?: string }): string {
  const aria = page.aria.length > ARIA_LIMIT ? `${page.aria.slice(0, ARIA_LIMIT)}\n(cut here)` : page.aria;
  const note = page.note ? `What the last action could not do: ${page.note}\n\n` : "";
  return `${note}Address: ${page.url}\nTitle: ${page.title}\nWhat the page contains, as an accessibility tree:\n${aria || "(the page could not be read)"}`;
}

export class AnswerTools {
  private preparing: Promise<string> | null = null;

  constructor(private readonly context: ToolContext) {}

  async call(name: string, args: Record<string, unknown>): Promise<ToolResult> {
    try {
      if (name === "look_at_page") return await this.look();
      if (name === "act_on_page") return await this.act(args);
      if (name === "point_at_moment") return this.point(args);
      if (name === "point_at_visual") return await this.pointVisual(args);
      if (name === "continue_show") return this.goOn();
      if (name === RECORD_CHANGE_TOOL.name) return await (this.context.onRecordChange?.(args) ?? { text: NO_CHANGES, isError: true });
      if (name === EDIT_CHANGE_TOOL.name) return await (this.context.onEditChange?.(args) ?? { text: NO_LIST, isError: true });
      if (name === REMOVE_CHANGE_TOOL.name) return await (this.context.onRemoveChange?.(args) ?? { text: NO_LIST, isError: true });
      return { text: `There is no tool named ${name}.`, isError: true };
    } catch (error) {
      return { text: message(error), isError: true };
    }
  }

  private async prepare(live: LivePage): Promise<string> {
    if (this.preparing) {
      await this.preparing;
      return "";
    }
    this.preparing = this.restore(live);
    return this.preparing;
  }

  private async restore(live: LivePage): Promise<string> {
    const { at } = this.context;
    if (at.snapshotId === null) return "";
    try {
      if (at.onPage) return "";
      await live.restore(at.snapshotId);
      return "";
    } catch (error) {
      return `The page could not be brought to the moment of the question: ${message(error)}\n`;
    }
  }

  private async look(): Promise<ToolResult> {
    const live = this.context.live;
    if (!live) return { text: NOT_AVAILABLE, isError: true };
    const note = await this.prepare(live);
    return { text: note + pageText(await live.look()), isError: false };
  }

  private async act(args: Record<string, unknown>): Promise<ToolResult> {
    const live = this.context.live;
    if (!live) return { text: NOT_AVAILABLE, isError: true };
    const beat = beatFrom(args, this.context.productUrl);
    const note = await this.prepare(live);
    let done: { url: string; status: number | null };
    try {
      done = await live.act(beat);
    } catch (error) {
      const page = await live.look().then(pageText, () => "");
      return { text: `${note}The action "${beat.text}" did not work: ${message(error)}${page ? `\n\n${page}` : ""}`, isError: true };
    }
    const picture = await live.screenshot().catch(() => null);
    await this.context.onAction({ text: beat.text, picture });
    const answered = done.status === null ? "" : `, which answered ${done.status}`;
    const page = await live.look().then(pageText, (error: unknown) => `The page could not be read afterwards: ${message(error)}`);
    return { text: `${note}Done: ${beat.text}. The page is at ${done.url}${answered}.\n\n${page}`, isError: false };
  }

  private goOn(): ToolResult {
    if (!this.context.onGoOn) return { text: "The show cannot be continued from here.", isError: true };
    this.context.onGoOn();
    return { text: "The show goes on for the viewer as soon as your reply has been said. Say at most a word or two, or nothing.", isError: false };
  }

  private point(args: Record<string, unknown>): ToolResult {
    const moment = field(args, "moment");
    const ms = parseClock(moment);
    if (ms === null) return { text: `"${moment}" is not a moment written as m:ss`, isError: true };
    const { duration } = this.context;
    if (ms > Math.ceil(duration / 1000) * 1000) {
      return { text: `The show is only ${clock(duration, "up")} long, so there is no moment ${moment}.`, isError: true };
    }
    this.context.onSeek(Math.min(ms, duration));
    return { text: `The viewer's player is now at ${clock(ms)}.`, isError: false };
  }

  private async pointVisual(args: Record<string, unknown>): Promise<ToolResult> {
    const visuals = this.context.visuals ?? [];
    const send = this.context.onPointVisual;
    if (visuals.length === 0 || !send) return { text: "This show has no animated visual with elements that can be pointed at.", isError: true };
    const raw = args.ids;
    if (!Array.isArray(raw) || raw.length === 0 || raw.some((id) => typeof id !== "string" || id.trim() === "")) {
      return { text: '"ids" must be a list of one or more element ids, such as ["api"]', isError: true };
    }
    const ids = [...new Set((raw as string[]).map((id) => id.trim()))];
    if (ids.length > MAX_POINTED) return { text: `Point at no more than ${MAX_POINTED} elements at once.`, isError: true };
    const text = field(args, "text").replace(/\s+/g, " ").trim().slice(0, POINTER_TEXT_CHARS);
    const { at } = this.context;

    let visual: ShowVisual | undefined;
    if (args.point !== undefined && args.point !== null) {
      const number = args.point;
      visual = typeof number === "number" && Number.isInteger(number) ? visuals.find((candidate) => candidate.pointIndex === number - 1) : undefined;
      if (!visual) return { text: `Point ${String(number)} has no animated visual to point at. ${pointsWithVisuals(visuals)}`, isError: true };
    } else {
      const own = visuals.find((candidate) => candidate.pointIndex === at.pointIndex);
      const ordered = own ? [own, ...visuals.filter((candidate) => candidate !== own)] : visuals;
      visual = ordered.find((candidate) => ids.every((id) => candidate.elements.some((element) => element.id === id))) ?? own ?? (visuals.length === 1 ? visuals[0] : undefined);
      if (!visual) return { text: `No visual of this show has ${ids.length === 1 ? "an element" : "all the elements"} ${ids.map((id) => `"${id}"`).join(", ")}. ${visuals.map(elementList).join(" ")}`, isError: true };
    }
    const chosen = visual;
    const found = ids.flatMap((id) => chosen.elements.find((element) => element.id === id) ?? []);
    const unknown = ids.filter((id) => !chosen.elements.some((element) => element.id === id));
    if (unknown.length > 0) {
      return { text: `The visual of point ${chosen.pointIndex + 1} has no element ${unknown.map((id) => `"${id}"`).join(", ")}. ${elementList(chosen)}`, isError: true };
    }

    const where = `the visual of point ${chosen.pointIndex + 1}`;
    const outcome = await send({ pointIndex: chosen.pointIndex, ids, text, time: pointingTime(this.context.timeline ?? null, chosen, ids, at) });
    if (outcome === "no answer") return { text: "The question is no longer being answered, so nothing was pointed at.", isError: true };
    if (outcome === "no page") return { text: "No page of the viewer is open right now, so nothing was shown.", isError: true };
    if (outcome === "unconfirmed") return { text: `Sent to the viewer's page: the pointer on ${names(found)} in ${where}. The page did not confirm that it is on the screen.`, isError: false };
    if (outcome.state === "playing") return { text: "The viewer's show is playing again, so nothing was pointed at.", isError: true };
    if (outcome.state === "failed") return { text: `The viewer's page could not draw ${where}, so nothing was pointed at.`, isError: true };
    const opened = outcome.opened === undefined ? undefined : chosen.elements.find((element) => element.id === outcome.opened);
    if (opened && ids.length === 1 && opened.id === ids[0]) return { text: `The viewer now sees the inside of ${names([opened])} in ${where}, opened on the picture they are looking at.`, isError: false };
    const applied = found.filter((element) => outcome.applied.includes(element.id));
    const skipped = found.filter((element) => !outcome.applied.includes(element.id));
    if (applied.length === 0) return { text: `Nothing was pointed at: the picture does not draw ${names(skipped)} at the step the viewer sees.`, isError: true };
    const rest = skipped.length > 0 ? ` Not pointed at, because the picture does not draw ${skipped.length === 1 ? "it" : "them"} at that step: ${names(skipped)}.` : "";
    return { text: `The viewer now sees ${where}${opened ? ` with ${names([opened])} opened,` : ""} zoomed in on ${names(applied)}, with the pointer${text ? ` saying "${text}"` : ""}.${rest}`, isError: false };
  }
}

function names(elements: VisualElement[]): string {
  return elements.map((element) => `"${element.label}" (${element.id})`).join(", ");
}

function elementList(visual: ShowVisual): string {
  return `The elements of the visual of point ${visual.pointIndex + 1}: ${visual.elements.map((element) => `${element.id} ("${element.label}")`).join(", ")}.`;
}

function pointsWithVisuals(visuals: ShowVisual[]): string {
  return `The points that have one: ${visuals.map((visual) => visual.pointIndex + 1).join(", ")}.`;
}
