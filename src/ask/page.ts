import type { ActionName, Beat, FindBy } from "../presentation.js";

export const LOOK_AT_PAGE = "look_at_page";
export const ACT_ON_PAGE = "act_on_page";
export const PAGE_TOOLS: ReadonlySet<string> = new Set([LOOK_AT_PAGE, ACT_ON_PAGE]);
export const NOT_AVAILABLE = "The live page is not available.";
export const ACTIONS: ActionName[] = ["goto", "click", "fill", "press", "select", "hover"];
export const FINDS: FindBy[] = ["role", "label", "text", "placeholder", "css"];

const ARIA_LIMIT = 6000;
const NEEDS_TARGET = new Set<ActionName>(["click", "fill", "select", "hover"]);
const UNKNOWN_PRODUCT = "http://product.invalid/";

export interface SeenPage {
  url: string;
  title: string;
  aria: string;
  note?: string;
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

export function pageText(page: SeenPage): string {
  const aria = page.aria.length > ARIA_LIMIT ? `${page.aria.slice(0, ARIA_LIMIT)}\n(cut here)` : page.aria;
  const note = page.note ? `What the last action could not do: ${page.note}\n\n` : "";
  return `${note}Address: ${page.url}\nTitle: ${page.title}\nWhat the page contains, as an accessibility tree:\n${aria || "(the page could not be read)"}`;
}

export function actedText(text: string, url: string, status: number | null, page: string): string {
  const answered = status === null ? "" : `, which answered ${status}`;
  return `Done: ${text}. The page is at ${url}${answered}.\n\n${page}`;
}

export function failedText(text: string, reason: string, page: string): string {
  return `The action "${text}" did not work: ${reason}${page ? `\n\n${page}` : ""}`;
}
