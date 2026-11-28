export interface TemplateFacts {
  size: string;
  limits: string;
  prepares: string[];
  reached: string;
  source?: string;
  packets?: boolean;
}

const FACTS: Record<string, TemplateFacts> = {
  flow: { size: "twelve nodes for a `flow`", limits: "up to twelve nodes, sixteen edges and four groups on one level", prepares: [], reached: "", packets: true },
  sequence: { size: "six parties for a `sequence`", limits: "up to six participants and fourteen messages", prepares: [], reached: "reached by the cursor" },
  pipeline: { size: "eight stages for a `pipeline`", limits: "up to eight stages and three lanes, and the `item` up to 28 characters", prepares: [], reached: "where the token is" },
  table: { size: "two tables for a `table`", limits: "up to two tables of eight rows and six columns, counting inserted rows and added columns", prepares: [], reached: "" },
  states: {
    size: "eight states for `states`",
    limits: "three to eight states and up to fourteen transitions; at most four layers with five states in one layer when the picture reads to the right, or six layers with three states in one when it reads down, a layer being the states at the same number of transitions from the start; labels of states and transitions up to 16 characters, sublabels up to 20, the `item` up to 16 and a `tag` up to 12; up to four transitions in one `via`",
    prepares: [],
    reached: "where the token is",
  },
  timeline: { size: "eight lanes for a `timeline`", limits: "up to eight lanes, three groups, sixteen spans with at most four in one lane, and six events; every span at least a hundredth of the axis long; up to six entries in `times` in one step", prepares: ["times"], source: "a measured or scheduled time, with the part of the context that gives it, for a `timeline`", reached: "passed by the now line" },
  chart: {
    size: "four tiles and eight categories for a `chart`",
    limits: "up to four tiles, two series (three on a stacked plot), eight categories on a bar plot or twelve on a line plot, and two thresholds; a `unit` up to 6 characters; up to eight entries in `values` in one step",
    prepares: ["values"],
    source: "a measured number, with the part of the context that gives it, for a `chart`", reached: "",
  },
  code: {
    size: "two panes of thirty lines for `code`",
    limits: "up to two panes of thirty lines each, folds not counted; a line of code up to 80 characters, a tab counting to the next multiple of four; up to four blocks of twelve lines and two folds in a pane; a pane's label is the file path, shortened to 28 characters, with the full path in `ref`",
    prepares: [],
    reached: "",
  },
  checklist: {
    size: "seven asks and eight pieces of work for a `checklist`",
    limits: "up to seven asks, eight work items and four risks; at most two `details` per item, a detail and an `outcome` up to 48 characters, three `answers` per work item and two entries in `about`",
    prepares: ["check"],
    source: "an ask in the person's words, or a risk the agent's report names, for a `checklist`", reached: "ticked",
  },
  schema: {
    size: "six entities for a `schema`",
    limits: "two to six entities of up to eight fields each, up to eight relations, at most three relations ending at one field or entity; a field `type` up to 24 characters; up to four entries in `alter` in one step",
    prepares: ["alter"],
    reached: "",
  },
  tree: {
    size: "thirty nodes for a `tree`",
    limits: "up to thirty nodes at all depths, three roots, eight children of one node, and a depth of four below the roots; in the `tree` look, labels and sublabels up to 20 characters and five nodes on one level; up to three ids in `expand` and `collapse` of one step",
    prepares: ["expand", "collapse"],
    reached: "",
  },
  buckets: {
    size: "five buckets and sixteen items for `buckets`",
    limits: "two to five buckets and up to sixteen items, at most eight slots in one bucket; up to six items that move, enter or leave in one step, three entries in `holds` in one step, and one bucket in a `via` list",
    prepares: ["holds", "capacity"],
    source: "an example item, marked as an example, for `buckets`", reached: "",
  },
  layout: { size: "twenty-four regions for a `layout`", limits: "up to twenty-four regions at all depths, six children of one region, three of a stack, a depth of four below the root, and two modals", prepares: [], reached: "" },
};

const GENERAL_LIMITS = "labels up to 28 characters, sublabels up to 32, badges up to 12, notes up to 200, at most six `data` entries and three `ref` entries per object, data and cell values up to 24 characters";

export const KIT_TEMPLATES: readonly string[] = Object.keys(FACTS);

export function factsOf(template: string): TemplateFacts | null {
  return FACTS[template] ?? null;
}

export function sizesText(templates: string[]): string {
  const sizes = templates.flatMap((template) => (FACTS[template] ? [FACTS[template].size] : []));
  return sizes.length === 0 ? "about ten objects" : sizes.join(", ");
}

export function limitsText(template: string): string {
  const own = FACTS[template]?.limits;
  return own ? `${GENERAL_LIMITS}; and for \`${template}\`: ${own}. Where the two differ, the limit for \`${template}\` holds` : GENERAL_LIMITS;
}

function names(fields: string[]): string {
  const quoted = fields.map((field) => `\`${field}\``);
  return quoted.length <= 1 ? (quoted[0] ?? "") : `${quoted.slice(0, -1).join(", ")} and ${quoted.at(-1) ?? ""}`;
}

export function preparesText(template: string): string {
  return names(["show", "hide", "set", "mark", ...(FACTS[template]?.prepares ?? [])]);
}

export function sourcesText(templates: string[]): string {
  const sources = templates.flatMap((template) => (FACTS[template]?.source ? [FACTS[template].source] : []));
  return sources.length === 0 ? "" : ` A thing that is not in a file says where it comes from instead: ${sources.join("; ")}.`;
}

export function stepCountsText(template: string): string {
  return FACTS[template]?.packets ? "at most four packets and three callouts in a step" : "at most three callouts in a step";
}

export function reachedText(template: string): string {
  const reached = FACTS[template]?.reached;
  return reached ? `in focus, moving, pulsing, called out or ${reached}` : "in focus, moving, pulsing or called out";
}
