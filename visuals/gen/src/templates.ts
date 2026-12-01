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
  "graph-walk": {
    size: "sixteen nodes for a `graph-walk`",
    limits: "up to sixteen nodes, thirty edges and four seeds; at most six layers with five nodes in one layer when the picture reads to the right, or five layers with four nodes in one when it reads down; up to eight nodes in the queue, six hops and one race in one step, four ghosts, and three nodes and edges with an `inside`; labels of nodes up to 16 characters, of edges 12, sublabels up to 20, a value and a `weight` up to 10, a failure text up to 20 and a `taintLabel` up to 12",
    prepares: ["write", "fail"],
    source: "an example node or link, marked as an example, for a `graph-walk`",
    reached: "reached by the walk",
  },
  anatomy: {
    size: "three parts for an `anatomy`",
    limits: "two to three parts, a decision of two outcomes and up to one ghost; up to ten terms in the rule, strings included; the text of a figure, `stored`, `total` or `threshold` up to 12 characters and a caption up to 10; up to four entries in `figures` in one step",
    prepares: ["figures", "evaluate", "decide"],
    source: "a figure, with the part of the context that gives it, for an `anatomy`",
    reached: "",
  },
  range: {
    size: "sixteen bands for a `range`",
    limits: "up to sixteen bands, three tiles, one comparison and one ghost; every band at least a hundredth of the axis wide; a band `label` up to 8 characters, the words of a side or of `active` up to 20 and a `unit` up to 6; one entry in `drain` in one step",
    prepares: ["drain"],
    source: "a measured number, with the part of the context that gives it, for a `range`",
    reached: "under the cursor",
  },
  "threshold-rails": {
    size: "eight iterations for `threshold-rails`",
    limits: "three to eight iterations, two rails and up to two ghosts; an iteration `label` up to 8 characters, a `failed` text up to 24, the words of a standing up to 10 and a `unit` up to 6",
    prepares: [],
    source: "a measured value, with the part of the context that gives it, for `threshold-rails`",
    reached: "reached by the cursor",
  },
  ruler: {
    size: "three windows and four pins for a `ruler`",
    limits: "up to two rates, three windows, four pins and two gaps, with at most two pins that have a `readout`; three to nine ticks on the reference scale; a `unit` up to 8 characters and the `label` of a rate up to 20; up to three entries in `place` in one step",
    prepares: ["place"],
    source: "a rate or a position, with the part of the context that gives it, for a `ruler`",
    reached: "",
  },
  formula: {
    size: "three lines for a `formula`",
    limits: "one to three lines, up to twelve terms in a line, two levels of fractions and groups and one result term in a line; a `text`, a `sym` or a `put` value up to 12 characters, a `sub` or a `sup` up to 8, a `unit` up to 6 and the `label` of a line up to 16; up to three entries in `put` and two in `strike` in one step",
    prepares: ["put", "strike"],
    source: "a number, with the part of the context that gives it, for a `formula`",
    reached: "",
  },
  "branch-map": {
    size: "four branches for a `branch-map`",
    limits: "up to four branches, ten commits on one branch, a run counting one, and fourteen columns; up to eight commits with a `label`, two chips on one branch, three brackets, three links and two connectors in one gutter; the `label` of a commit up to 16 characters, of a branch 32 and of a chip 24",
    prepares: [],
    reached: "",
  },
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
