import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { measureLimits } from "../src/limits.js";
import { limitsText } from "../src/templates.js";
import { visualsRoot } from "../src/util.js";

type Scene = Record<string, ReturnType<typeof JSON.parse>>;

function example(name: string): Scene {
  return JSON.parse(readFileSync(join(visualsRoot(), "examples", `${name}.json`), "utf8")) as Scene;
}

function soft(scene: Scene): string {
  return measureLimits(scene)
    .soft.map((issue) => `${issue.path}: ${issue.message}`)
    .join("\n");
}

function hard(scene: Scene): string {
  return measureLimits(scene)
    .hard.map((issue) => `${issue.path}: ${issue.message}`)
    .join("\n");
}

function times<T>(count: number, make: (index: number) => T): T[] {
  return Array.from({ length: count }, (_, index) => make(index));
}

const BASES: Record<string, string> = {
  states: "states-order-payment",
  timeline: "timeline-parallel-requests",
  chart: "chart-api-latency",
  code: "code-mailer-retry",
  checklist: "checklist-order-emails",
  schema: "schema-order-refunds",
  tree: "tree-refund-files",
  buckets: "buckets-email-retries",
  layout: "layout-order-export",
};

interface Mutation {
  template: keyof typeof BASES;
  rule: string;
  mutate: (scene: Scene) => void;
  expect: string;
  level?: "soft" | "hard";
}

const MUTATIONS: Mutation[] = [
  { template: "states", rule: "more than eight states", mutate: (s) => s.states.push(...times(4, (i) => ({ id: `extra-${i}`, label: `Extra ${i}` }))), expect: "states; up to 8 reads best" },
  { template: "states", rule: "fewer than three states", mutate: (s) => { s.states = s.states.slice(0, 2); s.transitions = []; s.steps = [{ say: "a" }, { say: "b" }, { say: "c" }, { say: "d" }]; }, expect: "2 states; 3 to 8 reads best" },
  { template: "states", rule: "more than twenty states", mutate: (s) => s.states.push(...times(15, (i) => ({ id: `extra-${i}`, label: `Extra ${i}` }))), expect: "states; the limit is 20", level: "hard" },
  { template: "states", rule: "more than fourteen transitions", mutate: (s) => s.transitions.push(...times(15 - s.transitions.length, (i) => ({ id: `t-${i}`, from: "created", to: "paid" }))), expect: "15 transitions; up to 14" },
  { template: "states", rule: "a via of five transitions", mutate: (s) => { s.steps[3].via = ["a", "b", "c", "d", "e"]; }, expect: "5 transitions in one via; up to 4" },
  { template: "states", rule: "a state label over 16", mutate: (s) => { s.states[0].label = "Created at checkout"; }, expect: "states[0].label: The label is 19 characters; up to 16" },
  { template: "states", rule: "a transition label over 16", mutate: (s) => { s.transitions[0].label = "customer checks out"; }, expect: "transitions[0].label: The label is 19 characters; up to 16" },
  { template: "states", rule: "a sublabel over 20", mutate: (s) => { s.states[0].sublabel = "created_at_checkout_x"; }, expect: "The sublabel is 21 characters; up to 20" },
  { template: "states", rule: "an item over 16", mutate: (s) => { s.item = "Order of a customer"; }, expect: "item: The item is 19 characters; up to 16" },
  { template: "states", rule: "a tag over 12", mutate: (s) => { s.steps[1].tag = "attempt 2 of 3"; }, expect: "steps[1].tag: The tag is 14 characters; up to 12" },
  { template: "states", rule: "a label set by a step over 16", mutate: (s) => { s.steps[1].set = { created: { label: "Created at checkout" } }; }, expect: "steps[1].set.created.label: The label is 19 characters; up to 16" },
  { template: "timeline", rule: "more than eight lanes", mutate: (s) => s.lanes.push(...times(9 - s.lanes.length, (i) => ({ id: `lane-${i}`, label: `L${i}` }))), expect: "9 lanes; up to 8" },
  { template: "timeline", rule: "more than three groups", mutate: (s) => { s.groups = times(4, (i) => ({ id: `group-${i}`, label: `G${i}` })); }, expect: "4 groups; up to 3" },
  { template: "timeline", rule: "more than sixteen spans", mutate: (s) => s.spans.push(...times(17 - s.spans.length, (i) => ({ id: `span-${i}`, lane: s.lanes[i % 4].id, label: "x", start: 800 + i * 10, end: 805 + i * 10 }))), expect: "spans; up to 16" },
  { template: "timeline", rule: "five spans in one lane", mutate: (s) => s.spans.push(...times(4, (i) => ({ id: `more-${i}`, lane: "render", label: "x", start: 1000 + i * 100, end: 1050 + i * 100 }))), expect: "spans in lane render; up to 4" },
  { template: "timeline", rule: "more than six events", mutate: (s) => { s.events = times(7, (i) => ({ id: `event-${i}`, label: `E${i}`, time: i * 100 })); }, expect: "7 events; up to 6" },
  { template: "timeline", rule: "seven entries in times", mutate: (s) => { s.steps[2].times = Object.fromEntries(times(7, (i) => [`t-${i}`, { start: 0 }])); }, expect: "7 entries in times in one step; up to 6" },
  { template: "timeline", rule: "a span under a hundredth of the axis", mutate: (s) => s.spans.push({ id: "blip", lane: "render", label: "blip", start: 1, end: 2 }), expect: 'Span "blip" is shorter than a hundredth of the axis' },
  { template: "chart", rule: "more than four tiles", mutate: (s) => s.tiles.push(...times(5 - s.tiles.length, (i) => ({ id: `tile-${i}`, label: `T${i}`, value: i }))), expect: "5 tiles; up to 4" },
  { template: "chart", rule: "three series side by side", mutate: (s) => s.plot.series.push({ id: "third", label: "Third", values: {} }), expect: "3 series; up to 2" },
  { template: "chart", rule: "four series on a stacked plot", mutate: (s) => { s.plot.stacked = true; delete s.plot.delta; s.plot.series.push({ id: "third", label: "Third", values: {} }, { id: "fourth", label: "Fourth", values: {} }); }, expect: "4 series; the limit is 3", level: "hard" },
  { template: "chart", rule: "nine categories on a bar plot", mutate: (s) => s.plot.categories.push(...times(9 - s.plot.categories.length, (i) => ({ id: `cat-${i}`, label: `C${i}` }))), expect: "9 categories on a bar plot; up to 8" },
  { template: "chart", rule: "thirteen categories on a line plot", mutate: (s) => { s.plot.kind = "line"; delete s.plot.horizontal; delete s.plot.delta; s.plot.categories.push(...times(13 - s.plot.categories.length, (i) => ({ id: `cat-${i}`, label: `C${i}` }))); }, expect: "13 categories on a line plot; up to 12" },
  { template: "chart", rule: "three thresholds", mutate: (s) => { s.plot.thresholds = times(3, (i) => ({ id: `line-${i}`, label: `L${i}`, value: i })); }, expect: "3 thresholds; up to 2" },
  { template: "chart", rule: "a tile unit over 6", mutate: (s) => { s.tiles[0].unit = "millis."; }, expect: "tiles[0].unit: The unit is 7 characters; up to 6" },
  { template: "chart", rule: "a plot unit over 6", mutate: (s) => { s.plot.unit = "millis."; }, expect: "plot.unit: The unit is 7 characters; up to 6" },
  { template: "chart", rule: "nine entries in values", mutate: (s) => { s.steps[2].values = Object.fromEntries(times(9, (i) => [`v.${i}`, i])); }, expect: "9 entries in values in one step; up to 8" },
  { template: "code", rule: "three panes", mutate: (s) => s.panes.push(...times(3 - s.panes.length, (i) => ({ id: `p-${i}`, label: "b.ts", lines: ["x"] }))), expect: "3 panes; up to 2" },
  { template: "code", rule: "four panes", mutate: (s) => s.panes.push(...times(4 - s.panes.length, (i) => ({ id: `p-${i}`, label: "b.ts", lines: ["x"] }))), expect: "4 panes; the limit is 3", level: "hard" },
  { template: "code", rule: "more than thirty lines in a pane", mutate: (s) => s.panes[0].lines.push(...times(30, (i) => `line ${i}`)), expect: "lines in one pane, folds not counted; up to 30" },
  { template: "code", rule: "a line over 80 characters", mutate: (s) => s.panes[0].lines.push("x".repeat(81)), expect: "A line of code is 81 characters wide; up to 80" },
  { template: "code", rule: "a tab counted to the next multiple of four", mutate: (s) => s.panes[0].lines.push(`  \t${"x".repeat(77)}`), expect: "A line of code is 81 characters wide" },
  { template: "code", rule: "five blocks in a pane", mutate: (s) => s.panes[0].lines.push(...times(5, (i) => ({ id: `blk-${i}`, lines: ["x"] }))), expect: "blocks in one pane; up to 4" },
  { template: "code", rule: "thirteen lines in a block", mutate: (s) => s.panes[0].lines.push({ id: "long", lines: times(13, (i) => `l${i}`) }), expect: "13 lines in one block, inner blocks included; up to 12" },
  { template: "code", rule: "blocks three deep", mutate: (s) => s.panes[0].lines.push({ id: "a1", lines: [{ id: "a2", lines: [{ id: "a3", lines: ["x"] }] }] }), expect: "nested more than two deep", level: "hard" },
  { template: "code", rule: "three folds in a pane", mutate: (s) => s.panes[0].lines.push({ skip: 1 }, "a", { skip: 1 }, "b", { skip: 1 }), expect: "folds in one pane; up to 2" },
  { template: "code", rule: "a block label over 28", mutate: (s) => s.panes[0].lines.push({ id: "named", label: "the retry loop with backoff x", lines: ["x"] }), expect: "The label is 29 characters; up to 28" },
  { template: "checklist", rule: "more than seven asks", mutate: (s) => s.asks.push(...times(8 - s.asks.length, (i) => ({ id: `ask-${i}`, label: `A${i}` }))), expect: "8 asks; up to 7" },
  { template: "checklist", rule: "more than eight work items", mutate: (s) => s.work.push(...times(9 - s.work.length, (i) => ({ id: `work-${i}`, label: `W${i}` }))), expect: "9 work items; up to 8" },
  { template: "checklist", rule: "more than four risks", mutate: (s) => { s.risks = times(5, (i) => ({ id: `risk-${i}`, label: `R${i}` })); }, expect: "5 risks; up to 4" },
  { template: "checklist", rule: "three details on an ask", mutate: (s) => { s.asks[0].details = ["a", "b", "c"]; }, expect: "asks[0].details: 3 details of one item; up to 2" },
  { template: "checklist", rule: "three details on a risk", mutate: (s) => { s.risks[0].details = ["a", "b", "c"]; }, expect: "risks[0].details: 3 details of one item; up to 2" },
  { template: "checklist", rule: "a detail over 48", mutate: (s) => { s.asks[1].details = ["x".repeat(49)]; }, expect: "A detail is 49 characters; up to 48" },
  { template: "checklist", rule: "an outcome over 48", mutate: (s) => { s.asks[2].outcome = "x".repeat(49); }, expect: "The outcome is 49 characters; up to 48" },
  { template: "checklist", rule: "four answers on a work item", mutate: (s) => { s.work[0].answers = s.asks.slice(0, 4).map((ask: Scene) => ask.id); }, expect: "4 asks one work item answers; up to 3" },
  { template: "checklist", rule: "three entries in about", mutate: (s) => { s.risks[0].about = s.asks.slice(0, 3).map((ask: Scene) => ask.id); }, expect: "3 entries in about; up to 2" },
  { template: "schema", rule: "more than six entities", mutate: (s) => s.entities.push(...times(7 - s.entities.length, (i) => ({ id: `table-${i}`, label: `t${i}`, fields: [{ id: "id", label: "id" }] }))), expect: "7 entities; up to 6" },
  { template: "schema", rule: "a single entity", mutate: (s) => { s.entities = s.entities.slice(0, 1); s.relations = []; }, expect: "1 entities; 2 to 6 reads best" },
  { template: "schema", rule: "nine fields in one entity", mutate: (s) => s.entities[0].fields.push(...times(9 - s.entities[0].fields.length, (i) => ({ id: `f-${i}`, label: `f_${i}` }))), expect: "entities[0].fields: 9 fields in one entity, hidden ones included; up to 8" },
  { template: "schema", rule: "nine relations", mutate: (s) => s.relations.push(...times(9 - s.relations.length, (i) => ({ id: `rel-${i}`, from: "orders", to: "customers", cardinality: "many-to-one" }))), expect: "9 relations; up to 8" },
  { template: "schema", rule: "four relations ending at one field", mutate: (s) => s.relations.push(...times(4, (i) => ({ id: `to-id-${i}`, from: "orders", to: "customers.id", cardinality: "many-to-one" }))), expect: "relations ending at customers.id; up to 3" },
  { template: "schema", rule: "a type over 24", mutate: (s) => { s.entities[0].fields[0].type = "x".repeat(25); }, expect: "The type is 25 characters; up to 24" },
  { template: "schema", rule: "five entries in alter", mutate: (s) => { s.steps[2].alter = Object.fromEntries(times(5, (i) => [`orders.f${i}`, { nullable: true }])); }, expect: "5 entries in alter in one step; up to 4" },
  { template: "tree", rule: "more than thirty nodes", mutate: (s) => s.nodes.push({ id: "many", label: "many", children: times(8, (i) => ({ id: `m-${i}`, label: `m${i}`, children: times(3, (j) => ({ id: `m-${i}-${j}`, label: "x" })) })) }), expect: "nodes in the tree, all depths, hidden ones included; up to 30" },
  { template: "tree", rule: "four roots", mutate: (s) => s.nodes.push(...times(4 - s.nodes.length, (i) => ({ id: `root-${i}`, label: `r${i}` }))), expect: "4 roots; up to 3" },
  { template: "tree", rule: "nine children of one node", mutate: (s) => s.nodes.push({ id: "wide", label: "wide", children: times(9, (i) => ({ id: `w-${i}`, label: `w${i}` })) }), expect: "9 children of one node; up to 8" },
  { template: "tree", rule: "a node at depth five", mutate: (s) => s.nodes.push({ id: "d0", label: "d0", children: [{ id: "d1", label: "d1", children: [{ id: "d2", label: "d2", children: [{ id: "d3", label: "d3", children: [{ id: "d4", label: "d4", children: [{ id: "d5", label: "d5" }] }] }] }] }] }), expect: "A node at depth 5; up to 4" },
  { template: "tree", rule: "six nodes at one depth in the tree look", mutate: (s) => { s.look = "tree"; s.nodes = [{ id: "root", label: "root", children: times(6, (i) => ({ id: `c-${i}`, label: `c${i}` })) }]; s.steps = times(4, () => ({ say: "a" })); }, expect: "6 nodes at depth 1 in the tree look; up to 5" },
  { template: "tree", rule: "a label over 20 in the tree look", mutate: (s) => { s.look = "tree"; s.nodes[0].label = "x".repeat(21); }, expect: "The label is 21 characters; up to 20" },
  { template: "tree", rule: "a sublabel over 20 in the tree look", mutate: (s) => { s.look = "tree"; s.nodes[0].sublabel = "x".repeat(21); }, expect: "The sublabel is 21 characters; up to 20" },
  { template: "tree", rule: "four ids in expand and collapse", mutate: (s) => { s.steps[2].expand = ["a", "b"]; s.steps[2].collapse = ["c", "d"]; }, expect: "4 ids in expand and collapse of one step; up to 3" },
  { template: "buckets", rule: "six buckets", mutate: (s) => s.buckets.push(...times(6 - s.buckets.length, (i) => ({ id: `b-${i}`, label: `B${i}` }))), expect: "6 buckets; up to 5" },
  { template: "buckets", rule: "one bucket", mutate: (s) => { s.buckets = [{ ...s.buckets[0], holds: [] }]; s.items = []; s.steps = times(4, () => ({ say: "a" })); }, expect: "1 buckets; 2 to 5 reads best" },
  { template: "buckets", rule: "seventeen items", mutate: (s) => s.items.push(...times(17 - s.items.length, (i) => ({ id: `extra-${i}`, label: `E${i}` }))), expect: "17 items; up to 16" },
  { template: "buckets", rule: "nine slots from a capacity", mutate: (s) => { s.buckets[0].capacity = 9; }, expect: "9 slots of bucket queue; up to 8" },
  { template: "buckets", rule: "nine slots from what a bucket holds", mutate: (s) => { delete s.buckets[3].capacity; s.items.push(...times(9, (i) => ({ id: `s-${i}`, label: `S${i}` }))); s.steps[1].holds = { sent: times(9, (i) => `s-${i}`) }; }, expect: "9 slots of bucket sent; up to 8" },
  { template: "buckets", rule: "nine slots from a capacity a step sets", mutate: (s) => { s.steps[1].capacity = { queue: 9 }; }, expect: "9 slots of bucket queue; up to 8" },
  { template: "buckets", rule: "seven items that enter in one step", mutate: (s) => { s.items.push(...times(7, (i) => ({ id: `n-${i}`, label: `N${i}` }))); s.steps[1].holds = { sent: times(7, (i) => `n-${i}`) }; }, expect: "7 items that move, enter or leave in one step; up to 6" },
  { template: "buckets", rule: "four entries in holds", mutate: (s) => { s.steps[1].holds = { queue: [], worker: [], retry: [], sent: [] }; }, expect: "4 entries in holds in one step; up to 3" },
  { template: "buckets", rule: "a via through two buckets", mutate: (s) => { s.steps[1].via = { m1: ["retry", "sent"] }; }, expect: "2 buckets in one via list; up to 1" },
  { template: "layout", rule: "more than twenty-four regions", mutate: (s) => s.screen.children.push({ id: "many", label: "Many", children: times(5, (i) => ({ id: `g-${i}`, label: `G${i}`, children: times(5, (j) => ({ id: `g-${i}-${j}`, kind: "text", label: "x" })) })) }), expect: "regions, all depths, hidden ones included; up to 24" },
  { template: "layout", rule: "seven children of one region", mutate: (s) => s.screen.children.push({ id: "row", label: "Row", arrange: "row", children: times(7, (i) => ({ id: `r-${i}`, kind: "button", label: `R${i}` })) }), expect: "7 children of one region; up to 6" },
  { template: "layout", rule: "a region at depth five", mutate: (s) => s.screen.children.push({ id: "d1", label: "d1", children: [{ id: "d2", label: "d2", children: [{ id: "d3", label: "d3", children: [{ id: "d4", label: "d4", children: [{ id: "d5", kind: "text", label: "d5" }] }] }] }] }), expect: "A region at depth 5; up to 4" },
  { template: "layout", rule: "four children of a stack", mutate: (s) => s.screen.children.push({ id: "alts", label: "Alts", arrange: "stack", children: times(4, (i) => ({ id: `alt-${i}`, kind: "text", label: `A${i}`, hidden: i > 0 })) }), expect: "4 children of one stack; up to 3" },
  { template: "layout", rule: "three modals", mutate: (s) => s.screen.children.push(...times(3, (i) => ({ id: `modal-${i}`, kind: "modal", label: `M${i}`, hidden: true }))), expect: "modals; up to 2" },
];

describe("review 3: every limit of the nine contracts, one mutation each", () => {
  it.each(Object.entries(BASES))("the %s example is within every limit before the mutation", (_template, file) => {
    const scene = example(file);
    expect(soft(scene)).toBe("");
    expect(hard(scene)).toBe("");
  });

  it.each(MUTATIONS.map((mutation) => [mutation.template, mutation.rule, mutation] as const))("%s: %s is reported", (_template, _rule, mutation) => {
    const scene = example(BASES[mutation.template] as string);
    mutation.mutate(scene);
    expect(mutation.level === "hard" ? hard(scene) : soft(scene)).toContain(mutation.expect);
  });
});

describe("review 3: limits the kit does not count or states wrongly", () => {
  it("warns about more than four layers of a states picture that reads to the right (states 11)", () => {
    const scene = example("states-order-payment");
    scene.states = times(6, (i) => ({ id: `s${i}`, label: `S${i}` }));
    scene.start = "s0";
    scene.transitions = times(5, (i) => ({ from: `s${i}`, to: `s${i + 1}` }));
    scene.steps = times(4, () => ({ say: "a" }));
    expect(soft(scene)).toMatch(/layer/i);
  });

  it("warns about more than five states in one layer of a states picture that reads to the right (states 11)", () => {
    const scene = example("states-order-payment");
    scene.states = [{ id: "root", label: "Root" }, ...times(6, (i) => ({ id: `s${i}`, label: `S${i}` }))];
    scene.start = "root";
    scene.transitions = times(6, (i) => ({ from: "root", to: `s${i}` }));
    scene.steps = times(4, () => ({ say: "a" }));
    expect(soft(scene)).toMatch(/layer|column/i);
  });

  it("does not tell the model that a tree has four levels when the contract allows a node at depth 4 below a root at depth 0", () => {
    const scene = example("tree-refund-files");
    scene.nodes.push({ id: "d0", label: "d0", children: [{ id: "d1", label: "d1", children: [{ id: "d2", label: "d2", children: [{ id: "d3", label: "d3", children: [{ id: "d4", label: "d4" }] }] }] }] });
    expect(soft(scene)).toBe("");
    expect(limitsText("tree")).not.toContain("four levels");
  });

  it("does not tell the model that a layout has four levels when the contract allows a region at depth 4 below the root at depth 0", () => {
    const scene = example("layout-order-export");
    scene.screen.children.push({ id: "d1", label: "d1", children: [{ id: "d2", label: "d2", children: [{ id: "d3", label: "d3", children: [{ id: "d4", kind: "text", label: "d4" }] }] }] });
    expect(soft(scene)).toBe("");
    expect(limitsText("layout")).not.toContain("four levels");
  });
});
