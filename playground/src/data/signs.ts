import flowCombos from "../../../visuals/test/fixtures/review-picture/combos.json";
import flowKinds from "../../../visuals/test/fixtures/review-picture/kinds-status-marks.json";
import pipelineFacts from "../../../visuals/test/fixtures/pipeline/statuses-marks.json";
import sequenceFacts from "../../../visuals/test/fixtures/review-sequence/facts.json";
import sequenceCombos from "../../../visuals/test/fixtures/sequence/combos.json";
import tableCombined from "../../../visuals/test/fixtures/review-table/marks-combined.json";
import tableMarks from "../../../visuals/test/fixtures/table/table-marks.json";
import type { CatalogItem } from "./catalog";
import type { Json } from "./visual";

const KINDS = ["user", "client", "service", "function", "worker", "agent", "database", "cache", "storage", "queue", "file", "external", "generic"] as const;
const SHAPES: readonly { kind: string; name: string }[] = [
  { kind: "service", name: "box" },
  { kind: "database", name: "cylinder" },
  { kind: "queue", name: "pipe" },
  { kind: "user", name: "person" },
  { kind: "external", name: "cloud" },
  { kind: "file", name: "page" },
];
const STATUSES = ["active", "busy", "ok", "error", "off"] as const;
const MARKS = ["added", "changed", "removed"] as const;

function flow(title: string, nodes: Json[], steps: Json[], extra: Json = {}): Json {
  return { version: 1, template: "flow", title, nodes, edges: [], ...extra, steps };
}

function kindsSheet(): Json {
  return flow(
    "Every kind of node",
    KINDS.map((kind) => ({ id: kind, kind, label: kind })),
    [{}],
  );
}

function statusSheet(): Json {
  const all = ["idle", ...STATUSES];
  const set: Json = {};
  for (const status of STATUSES) set[`s-${status}`] = { status };
  return flow(
    "Every status on a box",
    all.map((status) => ({ id: `s-${status}`, kind: "service", label: status })),
    [{ set }],
  );
}

function statusByShapeSheet(title: string, shapes: readonly { kind: string; name: string }[]): Json {
  const nodes: Json[] = [];
  const set: Json = {};
  for (const shape of shapes) {
    for (const status of STATUSES) {
      const id = `${shape.name}-${status}`;
      nodes.push({ id, kind: shape.kind, label: status, group: shape.name });
      set[id] = { status };
    }
  }
  return flow(title, nodes, [{ set }], { groups: shapes.map((shape) => ({ id: shape.name, label: shape.name })) });
}

function marksSheet(): Json {
  const nodes: Json[] = [];
  for (const mark of MARKS) for (const shape of SHAPES) nodes.push({ id: `${mark}-${shape.name}`, kind: shape.kind, label: shape.name, change: mark, group: mark });
  return flow("Every mark on every silhouette", nodes, [{}], { groups: MARKS.map((mark) => ({ id: mark, label: mark })) });
}

function combinedSheet(): Json {
  const nodes: Json[] = [];
  const set: Json = {};
  for (const mark of MARKS) {
    for (const status of STATUSES) {
      const id = `${mark}-${status}`;
      nodes.push({ id, kind: "service", label: status, sublabel: mark, change: mark, group: mark });
      set[id] = { status, badge: status === "error" ? "3 errors" : status === "busy" ? "slow" : "v2" };
    }
  }
  return flow("Status, mark and badge together", nodes, [{ set }], { groups: MARKS.map((mark) => ({ id: mark, label: mark })) });
}

function badgeSheet(): Json {
  const badges = ["1", "v2", "+1 row", "3 retries", "stale prices", "twenty-four characters!!"];
  const nodes: Json[] = badges.map((_, index) => ({ id: `b${String(index)}`, kind: index % 2 === 0 ? "service" : "database", label: `Badge ${String(index + 1)}` }));
  const set: Json = {};
  badges.forEach((badge, index) => {
    set[`b${String(index)}`] = { badge };
  });
  return flow("Badges, short to long", nodes, [{ set }]);
}

function linesSheet(): Json {
  const rows: { id: string; label: string; style?: string; change?: string; status?: string }[] = [
    { id: "sync", label: "sync", style: "sync" },
    { id: "async", label: "async", style: "async" },
    { id: "data", label: "data", style: "data" },
    { id: "added", label: "added", change: "added" },
    { id: "changed", label: "changed", change: "changed" },
    { id: "removed", label: "removed", change: "removed" },
    { id: "active", label: "active", status: "active" },
    { id: "error", label: "error", status: "error" },
    { id: "off", label: "off", status: "off" },
  ];
  const nodes: Json[] = [];
  const edges: Json[] = [];
  const set: Json = {};
  for (const row of rows) {
    nodes.push({ id: `${row.id}-a`, kind: "service", label: "From" }, { id: `${row.id}-b`, kind: "service", label: "To" });
    edges.push({ id: row.id, from: `${row.id}-a`, to: `${row.id}-b`, label: row.label, ...(row.style ? { style: row.style } : {}), ...(row.change ? { change: row.change } : {}) });
    if (row.status) set[row.id] = { status: row.status };
  }
  return { version: 1, template: "flow", title: "Lines: style, mark and status", nodes, edges, steps: [{ set }] };
}

function packetsSheet(): Json {
  const tones = ["request", "response", "event", "data", "error"];
  const nodes: Json[] = [];
  const edges: Json[] = [];
  for (const tone of tones) {
    nodes.push({ id: `${tone}-a`, kind: "service", label: "From" }, { id: `${tone}-b`, kind: "service", label: "To" });
    edges.push({ from: `${tone}-a`, to: `${tone}-b` });
  }
  return { version: 1, template: "flow", title: "Packets: the five tones", nodes, edges, steps: [{ send: tones.map((tone, index) => ({ path: [`${tone}-a`, `${tone}-b`], label: tone, tone, ...(index > 0 ? { with: "previous" } : {}) })) }] };
}

function attentionSheet(): Json {
  return {
    version: 1,
    template: "flow",
    title: "Focus, pulse, callout and the step title",
    nodes: [
      { id: "shop", kind: "client", label: "Web shop" },
      { id: "api", kind: "service", label: "Orders API", sublabel: "in focus, pulsing" },
      { id: "db", kind: "database", label: "Postgres", sublabel: "in focus" },
      { id: "queue", kind: "queue", label: "Events", sublabel: "dimmed" },
      { id: "mailer", kind: "worker", label: "Mailer", sublabel: "dimmed" },
    ],
    edges: [
      { from: "shop", to: "api", label: "POST" },
      { from: "api", to: "db", label: "INSERT" },
      { from: "api", to: "queue", label: "publish", style: "async" },
      { from: "queue", to: "mailer", label: "consume", style: "async" },
    ],
    steps: [{ title: "The step title sits in a corner", focus: ["api", "db"], pulse: ["api"], callout: [{ at: "db", text: "A callout pinned to a node" }, { at: "api->db", text: "And one pinned to a line" }] }],
  };
}

function framesSheet(): Json {
  return {
    version: 1,
    template: "flow",
    title: "Groups and a node that can be opened",
    nodes: [
      { id: "shop", kind: "client", label: "Web shop" },
      {
        id: "api",
        kind: "service",
        label: "Orders API",
        sublabel: "can be opened",
        group: "backend",
        inside: {
          nodes: [
            { id: "handler", kind: "function", label: "createOrder" },
            { id: "store", kind: "function", label: "saveOrder", change: "added" },
          ],
          edges: [{ from: "handler", to: "store", label: "order" }],
        },
      },
      { id: "db", kind: "database", label: "Postgres", group: "backend" },
      { id: "mailer", kind: "worker", label: "Mailer", group: "workers" },
      { id: "reports", kind: "worker", label: "Reports", group: "legacy" },
    ],
    edges: [
      { from: "shop", to: "api", label: "POST" },
      { from: "api", to: "db", label: "INSERT" },
      { from: "api", to: "mailer", label: "event", style: "async" },
      { from: "db", to: "reports", label: "read", style: "data" },
    ],
    groups: [
      { id: "backend", label: "Backend", change: "changed" },
      { id: "workers", label: "Workers", change: "added" },
      { id: "legacy", label: "Legacy", change: "removed" },
    ],
    steps: [{ set: { backend: { badge: "team A" }, api: { status: "active", badge: "v2" } } }, { open: "api", set: { api: { status: "ok" } } }],
  };
}

interface Draft {
  slug: string;
  title: string;
  note: string;
  scene: Json;
  step?: number;
  motion?: "full" | "reduced";
}

const GROUPS: { group: string; items: Draft[] }[] = [
  {
    group: "Flow: nodes",
    items: [
      { slug: "flow-kinds", title: "The thirteen kinds of node", note: "Six silhouettes (box, cylinder, pipe, person, cloud, page) and a small glyph for the exact kind.", scene: kindsSheet() },
      { slug: "flow-statuses", title: "The six statuses", note: "The glyph on the top-left corner: idle has none, active a dot, busy three dots, ok a tick, error a cross and a hatched body, off a slash and an empty body.", scene: statusSheet() },
      { slug: "flow-status-by-shape-a", title: "Every status on the box, the cylinder and the pipe", note: "One frame for each silhouette, five statuses in each.", scene: statusByShapeSheet("Statuses on box, cylinder and pipe", SHAPES.slice(0, 3)) },
      { slug: "flow-status-by-shape-b", title: "Every status on the person, the cloud and the page", note: "The person has no body to hatch or empty: look at how error and off read on it.", scene: statusByShapeSheet("Statuses on person, cloud and page", SHAPES.slice(3)) },
      { slug: "flow-marks", title: "The three marks on every silhouette", note: "added: solid accent outline and a plus. changed: dashed accent and a tilde. removed: dashed middle tone, a minus, the label struck through.", scene: marksSheet() },
      { slug: "flow-status-mark-badge", title: "Status, mark and badge together", note: "Every status under every mark, each with a badge: all four corners of a body in use.", scene: combinedSheet() },
      { slug: "flow-badges", title: "Badges from one character to the hard limit", note: "A pill on the top-right corner. It sits outside the body and moves nothing.", scene: badgeSheet() },
      { slug: "flow-every-kind-status-mark-a", title: "Every kind with statuses, marks and badges, round 1", note: "The review scene the designer's export shows, at its second step.", scene: flowKinds as Json, step: 1 },
      { slug: "flow-every-kind-status-mark-b", title: "Every kind with statuses, marks and badges, round 4", note: "The same scene at its fifth step: other combinations on the same kinds.", scene: flowKinds as Json, step: 4 },
    ],
  },
  {
    group: "Flow: lines, packets, frames",
    items: [
      { slug: "flow-lines", title: "Lines: three styles, three marks, three statuses", note: "sync solid, async dashed, data dotted. The mark colours the line; the status is a glyph at the midpoint.", scene: linesSheet() },
      { slug: "flow-packets", title: "Packets: the five tones, standing still", note: "Drawn with reduced motion, where a packet stands at the end of its path and the path is highlighted.", scene: packetsSheet(), motion: "reduced" },
      { slug: "flow-attention", title: "Focus, pulse, callouts and the step title", note: "Two objects in focus, the rest dimmed to 35 %; a pulse ring; a callout on a node and one on a line.", scene: attentionSheet() },
      { slug: "flow-groups", title: "Groups with marks and a badge, and a node that can be opened", note: "The sign that a node can be opened sits on its bottom-right corner.", scene: framesSheet(), step: 0 },
      { slug: "flow-open-node", title: "An open node: its frame, title and stubs", note: "Only the open node is drawn. Each line it has outside becomes a stub with the name of the node at the other end.", scene: framesSheet(), step: 1 },
      { slug: "flow-combinations", title: "Combinations under focus", note: "A review scene: error, active, busy and off with badges, some of them dimmed.", scene: flowCombos as Json, step: 0 },
    ],
  },
  {
    group: "Sequence",
    items: [
      { slug: "sequence-participants-messages", title: "Participants with every status, messages with every mark", note: "A stress scene: three styles of message under four marks, all idle.", scene: sequenceCombos as Json, step: 0 },
      { slug: "sequence-messages-active", title: "Every message active", note: "The same scene with the status active on every message.", scene: sequenceCombos as Json, step: 1 },
      { slug: "sequence-messages-error", title: "Every message in error, some in focus", note: "The same scene with the status error, and a focus that dims the rest.", scene: sequenceCombos as Json, step: 2 },
      { slug: "sequence-kinds", title: "Every fact on every kind of participant", note: "A review scene: six silhouettes as participants, each with an error status and a long badge.", scene: sequenceFacts as Json, step: 0 },
    ],
  },
  {
    group: "Pipeline",
    items: [
      { slug: "pipeline-statuses", title: "Stages with every status, mark and badge; lanes with marks", note: "A stress scene at its second step. The token sits below the active stage.", scene: pipelineFacts as Json, step: 1 },
      { slug: "pipeline-focus", title: "The same under focus, with a pulse and callouts", note: "The third step: everything that is not about the failure is dimmed.", scene: pipelineFacts as Json, step: 2 },
    ],
  },
  {
    group: "Table",
    items: [
      { slug: "table-marks", title: "Marks on rows, columns and cells", note: "A stress scene: marks from the definitions and three marks on single cells.", scene: tableMarks as Json, step: 0 },
      { slug: "table-updates", title: "Updated cells, a deleted row, a removed column", note: "The second step: old values struck through beside the new ones.", scene: tableMarks as Json, step: 1 },
      { slug: "table-marks-combined", title: "Marks in combination, with focus", note: "A review scene at its second step.", scene: tableCombined as Json, step: 1 },
    ],
  },
];

function number(index: number): string {
  return `S${String(index + 1).padStart(2, "0")}`;
}

export const SIGNS: CatalogItem[] = GROUPS.flatMap(({ group, items }) => items.map((item) => ({ ...item, group, kinds: [], step: item.step ?? 0 }))).map((item, index) => ({ number: number(index), ...item }));
