import type { CatalogItem } from "./catalog";
import type { Json } from "./visual";

type Step = Json;

const SHOP = { id: "shop", kind: "client", label: "Web shop" };
const API = { id: "api", kind: "service", label: "Orders API", sublabel: "POST /orders" };
const DB = { id: "db", kind: "database", label: "Postgres", sublabel: "orders" };
const QUEUE = { id: "queue", kind: "queue", label: "Events", sublabel: "order.created" };
const MAILER = { id: "mailer", kind: "worker", label: "Mailer" };

const CALL = { from: "shop", to: "api", label: "POST" };
const INSERT = { from: "api", to: "db", label: "INSERT" };
const PUBLISH = { from: "api", to: "queue", label: "publish", style: "async" };

function flow(title: string, nodes: Json[], edges: Json[], steps: Step[], extra: Json = {}): Json {
  return { version: 1, template: "flow", title, nodes, edges, ...extra, steps };
}

const BROWSER = { id: "browser", kind: "client", label: "Browser" };
const AUTH = { id: "auth", kind: "service", label: "Auth service" };
const SESSIONS = { id: "sessions", kind: "database", label: "Sessions" };

const LOGIN = { id: "login", from: "browser", to: "auth", label: "POST /login" };
const SAVE = { id: "save", from: "auth", to: "sessions", label: "save session", style: "async" };
const SIGN = { id: "sign", from: "auth", to: "auth", label: "sign the token" };
const TOKEN = { id: "token", from: "auth", to: "browser", label: "200 with a token", style: "reply" };

function sequence(title: string, participants: Json[], messages: Json[], steps: Step[]): Json {
  return { version: 1, template: "sequence", title, participants, messages, steps };
}

const STAGES = [
  { id: "build", label: "Build", sublabel: "compile and pack" },
  { id: "test", label: "Test", sublabel: "unit and e2e" },
  { id: "review", label: "Review", sublabel: "one approval" },
  { id: "deploy", label: "Deploy", sublabel: "production" },
];

function pipeline(title: string, stages: Json[], steps: Step[], extra: Json = {}): Json {
  return { version: 1, template: "pipeline", title, item: "Release 1.4", stages, ...extra, steps };
}

const ORDERS = {
  id: "orders",
  label: "orders",
  columns: [
    { id: "id", label: "id", align: "right" },
    { id: "customer", label: "customer" },
    { id: "total", label: "total", align: "right" },
    { id: "status", label: "status" },
  ],
  rows: [
    { id: "r1", cells: { id: 101, customer: "anna", total: "49.00", status: "new" } },
    { id: "r2", cells: { id: 102, customer: "boris", total: "15.50", status: "new" } },
  ],
};

function table(title: string, tables: Json[], steps: Step[]): Json {
  return { version: 1, template: "table", title, tables, steps };
}

interface Draft {
  slug: string;
  title: string;
  note: string;
  kinds: string[];
  scene: Json;
  hold?: number;
  motion?: "full" | "reduced";
}

const GROUPS: { group: string; items: Draft[] }[] = [
  {
    group: "Appearing and disappearing",
    items: [
      {
        slug: "appear-node",
        title: "A node appears",
        note: "The node fades in at its reserved place, and the line to it with it. Nothing else moves.",
        kinds: ["appear"],
        scene: flow("A node appears", [SHOP, API, { ...DB, hidden: true }], [CALL, INSERT], [{ show: ["db"] }]),
      },
      {
        slug: "disappear-node",
        title: "A node disappears",
        note: "The node fades out and its line leaves with it.",
        kinds: ["disappear"],
        scene: flow("A node disappears", [SHOP, API, DB], [CALL, INSERT], [{ hide: ["db"] }]),
      },
      {
        slug: "appear-edge",
        title: "A line appears between two nodes",
        note: "Only the line and its label fade in.",
        kinds: ["appear"],
        scene: flow("A line appears", [SHOP, API, DB], [CALL, { ...INSERT, hidden: true }], [{ show: ["api->db"] }]),
      },
      {
        slug: "appear-group",
        title: "A group appears with its nodes",
        note: "The frame, its nodes and their lines come in as one action.",
        kinds: ["appear"],
        scene: flow("A group appears", [SHOP, { ...API, group: "backend" }, { ...DB, group: "backend" }], [CALL, INSERT], [{ show: ["backend"] }], { groups: [{ id: "backend", label: "Backend", hidden: true }] }),
      },
      {
        slug: "appear-then-packet",
        title: "A packet waits for what appears",
        note: "The node fades in first; the packet starts only after it, 0.8 s later.",
        kinds: ["appear", "packet"],
        scene: flow("A packet waits for what appears", [SHOP, API, { ...DB, hidden: true }], [CALL, INSERT], [{ show: ["db"], send: [{ path: ["api", "db"], label: "INSERT" }] }]),
      },
    ],
  },
  {
    group: "Packets along a line",
    items: [
      {
        slug: "packet-request",
        title: "Packet: request",
        note: "A filled accent capsule. It leaves the first node, eases in and out, and vanishes on arrival. 2.4 s for one line.",
        kinds: ["packet"],
        scene: flow("Packet: request", [SHOP, API], [CALL], [{ send: [{ path: ["shop", "api"], label: "order", tone: "request" }] }]),
      },
      {
        slug: "packet-response",
        title: "Packet: response",
        note: "An outlined accent capsule, travelling against the arrow.",
        kinds: ["packet"],
        scene: flow("Packet: response", [SHOP, API], [CALL], [{ send: [{ path: ["api", "shop"], label: "201 Created", tone: "response" }] }]),
      },
      {
        slug: "packet-event",
        title: "Packet: event",
        note: "A filled accent diamond, here on a dashed (async) line.",
        kinds: ["packet"],
        scene: flow("Packet: event", [API, QUEUE], [PUBLISH], [{ send: [{ path: ["api", "queue"], label: "order.created", tone: "event" }] }]),
      },
      {
        slug: "packet-data",
        title: "Packet: data",
        note: "An outlined ink capsule, here on a dotted (data) line.",
        kinds: ["packet"],
        scene: flow("Packet: data", [API, DB], [{ ...INSERT, label: "rows", style: "data" }], [{ send: [{ path: ["db", "api"], label: "3 rows", tone: "data" }] }]),
      },
      {
        slug: "packet-error",
        title: "Packet: error",
        note: "An ink-filled capsule with a cross.",
        kinds: ["packet"],
        scene: flow("Packet: error", [SHOP, API], [CALL], [{ send: [{ path: ["api", "shop"], label: "500", tone: "error" }] }]),
      },
      {
        slug: "packet-no-label",
        title: "Packet without a label",
        note: "The bare shape of each tone, one after another.",
        kinds: ["packet"],
        scene: flow(
          "Packets without labels",
          [SHOP, API],
          [CALL],
          [{ send: [{ path: ["shop", "api"], tone: "request" }, { path: ["api", "shop"], tone: "response" }, { path: ["shop", "api"], tone: "event" }, { path: ["api", "shop"], tone: "data" }, { path: ["api", "shop"], tone: "error" }] }],
        ),
      },
      {
        slug: "packet-two-hops",
        title: "A packet through a node",
        note: "One packet on a path of two lines: 2.4 s for each. It slides into the node it passes, which lights softly in the accent, and comes out on the other side without stopping.",
        kinds: ["packet"],
        scene: flow("A packet through a node", [SHOP, API, DB], [CALL, INSERT], [{ send: [{ path: ["shop", "api", "db"], label: "order" }] }]),
      },
      {
        slug: "packet-groups",
        title: "Packets one after another and together",
        note: "The first packet flies alone. The next two start together when it has arrived.",
        kinds: ["packet"],
        scene: flow(
          "Packets in groups",
          [SHOP, API, DB, QUEUE],
          [CALL, INSERT, PUBLISH],
          [{ send: [{ path: ["shop", "api"], label: "order" }, { path: ["api", "db"], label: "INSERT", tone: "data" }, { path: ["api", "queue"], label: "event", tone: "event", with: "previous" }] }],
        ),
      },
      {
        slug: "packet-arrival-change",
        title: "A change that waits for the packet",
        note: "The status and the badge of the database change at the moment the packet arrives, not before.",
        kinds: ["packet", "set"],
        scene: flow("A change on arrival", [API, DB], [INSERT], [{ send: [{ path: ["api", "db"], label: "INSERT" }], set: { db: { status: "ok", badge: "+1 row" } } }]),
      },
      {
        slug: "packet-repeat",
        title: "A packet repeats while the step is shown",
        note: "After the run ends the packet flies again every 1.5 s plus its own flight. Nothing else repeats.",
        kinds: ["packet"],
        hold: 8900,
        scene: flow("A packet repeats", [SHOP, API], [CALL], [{ send: [{ path: ["shop", "api"], label: "order" }] }]),
      },
      {
        slug: "packet-reduced-motion",
        title: "A packet with reduced motion",
        note: "For a viewer who asked for less motion: the packet does not move. It stands at the end of its path and the path is highlighted.",
        kinds: ["packet"],
        motion: "reduced",
        hold: 2500,
        scene: flow("A packet with reduced motion", [SHOP, API, DB], [CALL, INSERT], [{ send: [{ path: ["shop", "api", "db"], label: "order" }] }]),
      },
    ],
  },
  {
    group: "Attention",
    items: [
      {
        slug: "focus",
        title: "Focus",
        note: "The named objects stay bright, the rest dims to 35 %. The next step has no focus, so everything returns.",
        kinds: ["focus"],
        scene: flow("Focus", [SHOP, API, DB, QUEUE], [CALL, INSERT, PUBLISH], [{ focus: ["api", "db"] }, {}]),
      },
      {
        slug: "pulse",
        title: "Pulse",
        note: "An ink ring grows from the body and fades, once every 1.2 s, for as long as the step is shown. First on a node, then on a line.",
        kinds: ["pulse"],
        hold: 3200,
        scene: flow("Pulse", [SHOP, API, DB], [CALL, INSERT], [{ pulse: ["api"] }, { pulse: ["api->db"] }]),
      },
      {
        slug: "callout",
        title: "Callout",
        note: "A note bubble pinned to an object: first to a node, then to a line. It leaves when the step ends.",
        kinds: ["callout"],
        hold: 1800,
        scene: flow("Callout", [SHOP, API, DB], [CALL, INSERT], [{ callout: [{ at: "api", text: "Checks the cart first" }] }, { callout: [{ at: "api->db", text: "One transaction" }] }]),
      },
      {
        slug: "title",
        title: "Step title",
        note: "A short caption in the corner of the picture. It fades out and the next one fades in.",
        kinds: ["title"],
        hold: 1500,
        scene: flow("Step title", [SHOP, API, DB], [CALL, INSERT], [{ title: "The order is saved" }, { title: "Then the email is queued" }]),
      },
    ],
  },
  {
    group: "Status, badge, label, mark",
    items: [
      {
        slug: "status",
        title: "Status of a node",
        note: "active, busy, ok, error, off, then back to idle. The glyph sits on the top-left corner; error also hatches the body, off empties it.",
        kinds: ["set"],
        hold: 1100,
        scene: flow("Status of a node", [SHOP, API, DB], [CALL, INSERT], [{ set: { api: { status: "active" } } }, { set: { api: { status: "busy" } } }, { set: { api: { status: "ok" } } }, { set: { api: { status: "error" } } }, { set: { api: { status: "off" } } }, { set: { api: { status: null } } }]),
      },
      {
        slug: "badge",
        title: "Badge",
        note: "A pill on the top-right corner: set, changed, removed.",
        kinds: ["set"],
        scene: flow("Badge", [SHOP, API, DB], [CALL, INSERT], [{ set: { api: { badge: "v2" } } }, { set: { api: { badge: "3 retries" } } }, { set: { api: { badge: null } } }]),
      },
      {
        slug: "label",
        title: "Label and sublabel change",
        note: "The text changes inside a body sized for the longest text it ever has, so nothing moves.",
        kinds: ["set"],
        scene: flow("Label and sublabel", [SHOP, API, DB], [CALL, INSERT], [{ set: { api: { label: "Orders API v2", sublabel: "POST /v2/orders" } } }, { set: { api: { label: null, sublabel: null } } }]),
      },
      {
        slug: "edge-status",
        title: "Status of a line",
        note: "active (a chevron and a heavier line), error, off, then back.",
        kinds: ["set"],
        hold: 1100,
        scene: flow("Status of a line", [SHOP, API], [CALL], [{ set: { "shop->api": { status: "active" } } }, { set: { "shop->api": { status: "error" } } }, { set: { "shop->api": { status: "off" } } }, { set: { "shop->api": { status: null } } }]),
      },
      {
        slug: "mark-node",
        title: "Change mark on a node",
        note: "added (solid accent outline, plus), changed (dashed accent, tilde), removed (dashed middle tone, minus, label struck), then none.",
        kinds: ["mark"],
        hold: 1100,
        scene: flow("Mark on a node", [SHOP, API, DB], [CALL, INSERT], [{ mark: { api: "added" } }, { mark: { api: "changed" } }, { mark: { api: "removed" } }, { mark: { api: "none" } }]),
      },
      {
        slug: "mark-edge",
        title: "Change mark on a line",
        note: "added, changed, removed, none: the mark colours the line and puts its glyph before the label.",
        kinds: ["mark"],
        hold: 1100,
        scene: flow("Mark on a line", [SHOP, API], [CALL], [{ mark: { "shop->api": "added" } }, { mark: { "shop->api": "changed" } }, { mark: { "shop->api": "removed" } }, { mark: { "shop->api": "none" } }]),
      },
    ],
  },
  {
    group: "Camera and opening a node",
    items: [
      {
        slug: "camera",
        title: "Camera",
        note: "The camera zooms to two objects in 0.8 s, then back to the whole picture.",
        kinds: ["camera"],
        hold: 1200,
        scene: flow("Camera", [SHOP, API, DB, QUEUE, MAILER], [CALL, INSERT, PUBLISH, { from: "queue", to: "mailer", label: "consume", style: "async" }], [{ camera: ["api", "db"] }, { camera: "all" }]),
      },
      {
        slug: "open-node",
        title: "A node opens and closes",
        note: "The body turns into a frame, the rest fades out, the inner flow fades in; the camera fits the frame. Then the same in reverse.",
        kinds: ["open", "camera"],
        hold: 1500,
        scene: flow(
          "A node opens",
          [
            SHOP,
            {
              ...API,
              inside: {
                direction: "down",
                nodes: [
                  { id: "handler", kind: "function", label: "createOrder" },
                  { id: "validate", kind: "function", label: "validateCart" },
                  { id: "store", kind: "function", label: "saveOrder" },
                ],
                edges: [
                  { from: "handler", to: "validate", label: "1" },
                  { from: "handler", to: "store", label: "2" },
                ],
              },
            },
            DB,
          ],
          [CALL, INSERT],
          [{ open: "api" }, { open: null }],
        ),
      },
      {
        slug: "packet-inside-open-node",
        title: "A packet inside an open node",
        note: "The node opens; in the next step a packet travels between its inner nodes.",
        kinds: ["open", "packet"],
        hold: 1200,
        scene: flow(
          "A packet inside an open node",
          [
            SHOP,
            {
              ...API,
              inside: {
                nodes: [
                  { id: "handler", kind: "function", label: "createOrder" },
                  { id: "store", kind: "function", label: "saveOrder" },
                ],
                edges: [{ from: "handler", to: "store", label: "order" }],
              },
            },
            DB,
          ],
          [CALL, INSERT],
          [{ open: "api" }, { send: [{ path: ["handler", "store"], label: "order" }] }, { open: null }],
        ),
      },
    ],
  },
  {
    group: "Sequence: messages",
    items: [
      {
        slug: "message-sync",
        title: "Message: sync",
        note: "A solid line with a filled arrowhead, drawn from the sender to the receiver in 0.5 s.",
        kinds: ["message"],
        scene: sequence("Message: sync", [BROWSER, AUTH], [LOGIN], [{ at: "login" }]),
      },
      {
        slug: "message-async",
        title: "Message: async",
        note: "A dashed line with an open arrowhead.",
        kinds: ["message"],
        scene: sequence("Message: async", [AUTH, SESSIONS], [SAVE], [{ at: "save" }]),
      },
      {
        slug: "message-reply",
        title: "Message: reply",
        note: "A dotted line, back to the caller.",
        kinds: ["message"],
        scene: sequence("Message: reply", [BROWSER, AUTH], [TOKEN], [{ at: "token" }]),
      },
      {
        slug: "message-self",
        title: "Message to itself",
        note: "A loop on the participant's own lifeline.",
        kinds: ["message"],
        scene: sequence("Message to itself", [BROWSER, AUTH], [SIGN], [{ at: "sign" }]),
      },
      {
        slug: "messages-in-a-row",
        title: "Several messages in one step",
        note: "The cursor passes four messages: they are drawn one after another, 0.5 s each.",
        kinds: ["message"],
        scene: sequence("Several messages in one step", [BROWSER, AUTH, SESSIONS], [LOGIN, SAVE, SIGN, TOKEN], [{ at: "end" }]),
      },
      {
        slug: "cursor-back",
        title: "The cursor moves back",
        note: "Messages past the cursor vanish at once, without animation.",
        kinds: ["message"],
        hold: 1200,
        scene: sequence("The cursor moves back", [BROWSER, AUTH, SESSIONS], [LOGIN, SAVE, SIGN, TOKEN], [{ at: "end" }, { at: "login" }]),
      },
      {
        slug: "participant-appears",
        title: "A participant appears with its messages",
        note: "The cursor is already at the end; the hidden participant fades in and brings its message with it.",
        kinds: ["appear"],
        scene: sequence("A participant appears", [BROWSER, AUTH, { ...SESSIONS, hidden: true }], [LOGIN, SAVE, TOKEN], [{ at: "end" }, { show: ["sessions"] }]),
      },
      {
        slug: "message-callout",
        title: "A callout and a pulse that wait for the message",
        note: "Both start when the message they sit on has been drawn.",
        kinds: ["message", "callout", "pulse"],
        hold: 2400,
        scene: sequence("A callout waits for its message", [BROWSER, AUTH], [LOGIN, TOKEN], [{ at: "login" }, { at: "token", callout: [{ at: "token", text: "Valid for 15 minutes" }], pulse: ["token"] }]),
      },
      {
        slug: "message-status-mark",
        title: "Status and mark of a message",
        note: "active, error, off on one message; then added, changed, removed on another.",
        kinds: ["set", "mark"],
        hold: 1100,
        scene: sequence(
          "Status and mark of a message",
          [BROWSER, AUTH],
          [LOGIN, TOKEN],
          [{ at: "end" }, { set: { login: { status: "active" } } }, { set: { login: { status: "error" } } }, { set: { login: { status: "off" } } }, { set: { login: { status: null } }, mark: { token: "added" } }, { mark: { token: "changed" } }, { mark: { token: "removed" } }],
        ),
      },
    ],
  },
  {
    group: "Pipeline: the token",
    items: [
      {
        slug: "token-step",
        title: "The token moves one stage at a time",
        note: "From before the first stage to after the last. The stage behind it gets a tick, the stage it stands on becomes active.",
        kinds: ["token"],
        scene: pipeline("The token moves", STAGES, [{ at: "build" }, { at: "test" }, { at: "review" }, { at: "deploy" }, { at: "end" }]),
      },
      {
        slug: "token-several-stages",
        title: "The token passes several stages in one move",
        note: "One action made of segments. Each stage changes its status as the token reaches it.",
        kinds: ["token"],
        scene: pipeline("The token passes several stages", STAGES, [{ at: "deploy" }]),
      },
      {
        slug: "token-back",
        title: "The token moves back",
        note: "It does not travel: it fades out at the old stage and fades in at the new one.",
        kinds: ["token"],
        hold: 1200,
        scene: pipeline("The token moves back", STAGES, [{ at: "review" }, { at: "build" }]),
      },
      {
        slug: "token-arrival-change",
        title: "A change that waits for the token",
        note: "The error status, the badge and the pulse of the stage start when the token arrives.",
        kinds: ["token", "set", "pulse"],
        hold: 2600,
        scene: pipeline("A change on arrival", STAGES, [{ at: "build" }, { at: "test", set: { test: { status: "error", badge: "2 failed" } }, pulse: ["test"] }]),
      },
      {
        slug: "token-lanes",
        title: "The token crosses lanes",
        note: "Stages in three lanes: the token follows the arrows from lane to lane.",
        kinds: ["token"],
        scene: pipeline(
          "The token crosses lanes",
          [
            { id: "push", label: "Push", lane: "dev" },
            { id: "build", label: "Build", lane: "ci" },
            { id: "test", label: "Test", lane: "ci" },
            { id: "approve", label: "Approve", lane: "dev" },
            { id: "deploy", label: "Deploy", lane: "prod" },
          ],
          [{ at: "push" }, { at: "test" }, { at: "approve" }, { at: "deploy" }],
          { lanes: [{ id: "dev", label: "Developer" }, { id: "ci", label: "CI" }, { id: "prod", label: "Production" }] },
        ),
      },
    ],
  },
  {
    group: "Table: rows and columns",
    items: [
      {
        slug: "table-insert",
        title: "A row is inserted",
        note: "The row comes in after the last row, marked as added, into space the table kept for it.",
        kinds: ["insert"],
        scene: table("A row is inserted", [ORDERS], [{ apply: [{ table: "orders", insert: { id: "r3", cells: { id: 103, customer: "vera", total: "230.00", status: "new" } } }] }]),
      },
      {
        slug: "table-update",
        title: "A cell is updated",
        note: "The old value is struck through next to the new one, and the cell is marked as changed. At the next step the old value leaves.",
        kinds: ["update"],
        hold: 1300,
        scene: table("A cell is updated", [ORDERS], [{ apply: [{ table: "orders", update: "r1", cells: { status: "paid" } }] }, {}]),
      },
      {
        slug: "table-delete",
        title: "A row is deleted",
        note: "The row stays in the picture, marked as removed, its values struck through.",
        kinds: ["delete"],
        scene: table("A row is deleted", [ORDERS], [{ apply: [{ table: "orders", delete: "r2" }] }]),
      },
      {
        slug: "table-add-column",
        title: "A column is added",
        note: "The column comes in after the last one, marked as added, filled with one value for every row.",
        kinds: ["addColumn"],
        scene: table("A column is added", [ORDERS], [{ apply: [{ table: "orders", addColumn: { id: "paid-at", label: "paid_at", sublabel: "timestamp" }, fill: null }] }]),
      },
      {
        slug: "table-remove-column",
        title: "A column is removed",
        note: "The column stays in the picture, marked as removed.",
        kinds: ["removeColumn"],
        scene: table("A column is removed", [ORDERS], [{ apply: [{ table: "orders", removeColumn: "status" }] }]),
      },
      {
        slug: "table-appears",
        title: "A table appears",
        note: "A hidden table fades in at its reserved place, with its rows.",
        kinds: ["appear"],
        scene: table(
          "A table appears",
          [
            ORDERS,
            {
              id: "history",
              label: "order_history",
              hidden: true,
              change: "added",
              columns: [
                { id: "order", label: "order_id", align: "right" },
                { id: "to", label: "to" },
              ],
              rows: [{ id: "h1", cells: { order: 101, to: "paid" } }],
            },
          ],
          [{ show: ["history"] }],
        ),
      },
      {
        slug: "table-marks",
        title: "Marks on a row, a column and a cell",
        note: "A row's mark is a bar on its left edge, a column's a bar on its header, a cell's an inset outline.",
        kinds: ["mark"],
        hold: 1100,
        scene: table("Marks in a table", [ORDERS], [{ mark: { "orders#r1": "changed" } }, { mark: { "orders.total": "added" } }, { mark: { "orders#r2.status": "removed" } }, { mark: { "orders#r1": "none", "orders.total": "none", "orders#r2.status": "none" } }]),
      },
      {
        slug: "table-focus",
        title: "Focus in a table",
        note: "A row, then a column, then one cell stay bright; the rest dims.",
        kinds: ["focus"],
        hold: 1100,
        scene: table("Focus in a table", [ORDERS], [{ focus: ["orders#r1"] }, { focus: ["orders.total"] }, { focus: ["orders#r2.status"] }, {}]),
      },
    ],
  },
  {
    group: "Deck: from scene to scene",
    items: [
      {
        slug: "scene-cross-fade",
        title: "Cross-fade to the next scene",
        note: "In a deck the first step of a new scene cross-fades from the previous picture in 0.8 s. The product mounts one scene per visual, so this is drawn with createViz.",
        kinds: ["scene"],
        hold: 1200,
        scene: {
          version: 1,
          title: "Two scenes",
          scenes: [
            { id: "rollout", template: "pipeline", title: "The rollout", item: "Release 1.4", stages: STAGES, steps: [{ at: "deploy" }] },
            { id: "after", template: "flow", title: "What changed", nodes: [SHOP, API, DB], edges: [CALL, INSERT], steps: [{ send: [{ path: ["shop", "api", "db"], label: "order" }] }] },
          ],
        },
      },
    ],
  },
  {
    group: "Packets passing through nodes",
    items: [
      {
        slug: "packet-through-kinds",
        title: "A packet through every silhouette",
        note: "One packet from a person to a page, through a box, a pipe, a cylinder and a cloud. It slides into each node it passes and comes out on the other side; the node lights softly in the accent while the packet is inside.",
        kinds: ["packet"],
        scene: flow(
          "A packet through every silhouette",
          [
            { id: "customer", kind: "user", label: "Customer" },
            { id: "shop", kind: "client", label: "Web shop" },
            { id: "events", kind: "queue", label: "Events" },
            { id: "orders", kind: "database", label: "Orders" },
            { id: "stripe", kind: "external", label: "Stripe" },
            { id: "invoice", kind: "file", label: "Invoice" },
          ],
          [
            { from: "customer", to: "shop", label: "buys" },
            { from: "shop", to: "events", label: "publish", style: "async" },
            { from: "events", to: "orders", label: "store" },
            { from: "orders", to: "stripe", label: "charge" },
            { from: "stripe", to: "invoice", label: "write" },
          ],
          [{ send: [{ path: ["customer", "shop", "events", "orders", "stripe", "invoice"], label: "order" }] }],
        ),
      },
      {
        slug: "packet-there-and-back",
        title: "A packet there and back",
        note: "The path turns round in the database and passes the API twice. The packet goes into the database, lights it, and comes back out the way it went in.",
        kinds: ["packet"],
        scene: flow("A packet there and back", [SHOP, API, DB], [CALL, INSERT], [{ send: [{ path: ["shop", "api", "db", "api", "shop"], label: "query" }] }]),
      },
      {
        slug: "packet-two-through-one",
        title: "Two packets through one node at once",
        note: "Two packets start together and pass the API at the same time, one each way. The light of the node is the stronger of the two.",
        kinds: ["packet"],
        scene: flow(
          "Two packets through one node",
          [SHOP, API, DB, QUEUE],
          [CALL, INSERT, PUBLISH],
          [{ send: [{ path: ["shop", "api", "db"], label: "order" }, { path: ["queue", "api", "shop"], label: "ack", tone: "response", with: "previous" }] }],
        ),
      },
      {
        slug: "packet-through-dimmed",
        title: "A packet through a dimmed node",
        note: "The API is dimmed by the focus. The packet is never dimmed, and neither is the light it makes in the node it passes.",
        kinds: ["packet", "focus"],
        scene: flow("A packet through a dimmed node", [SHOP, API, DB], [CALL, INSERT], [{ focus: ["shop", "db"], send: [{ path: ["shop", "api", "db"], label: "order" }] }]),
      },
    ],
  },
];

function number(index: number): string {
  return `A${String(index + 1).padStart(2, "0")}`;
}

export const ANIMATIONS: CatalogItem[] = GROUPS.flatMap(({ group, items }) => items.map((item) => ({ ...item, group }))).map((item, index) => ({ number: number(index), ...item }));
