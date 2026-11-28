import type { Json } from "./visual";

export interface OwnScene {
  id: string;
  note: string;
  scene: Json;
}

const CLICKABLE: Json = {
  version: 1,
  id: "clickable-nodes",
  template: "flow",
  title: "Order emails: every node answers a click",
  summary: "The order email feature, drawn so that every node the work changed can be entered and every other node is asked about.",
  direction: "right",
  nodes: [
    { id: "customer", kind: "user", label: "Customer", note: "The person who pays. Nothing changed here." },
    { id: "web", kind: "client", label: "Web shop", sublabel: "/checkout", note: "The checkout page. It did not change.", ref: [{ file: "web/src/pages/Checkout.tsx" }] },
    {
      id: "api",
      kind: "service",
      label: "Orders API",
      sublabel: "POST /orders",
      group: "backend",
      change: "changed",
      note: "Validates the cart, saves the order, and now also publishes an event.",
      ref: [{ file: "api/src/orders/create.ts", line: 31, symbol: "createOrder" }],
      inside: {
        direction: "down",
        nodes: [
          { id: "handler", kind: "function", label: "createOrder", note: "The entry point of POST /orders." },
          { id: "validate", kind: "function", label: "validateCart", note: "Checks prices and stock before anything is saved." },
          { id: "save", kind: "function", label: "saveOrder", note: "Writes the order and its items in one transaction." },
          { id: "publish", kind: "function", label: "publishEvent", sublabel: "order.created", change: "added", note: "New: hands a message to the events queue after the order is saved." },
        ],
        edges: [
          { from: "handler", to: "validate", label: "1" },
          { from: "handler", to: "save", label: "2" },
          { from: "handler", to: "publish", label: "3", change: "added" },
        ],
      },
    },
    { id: "db", kind: "database", label: "Postgres", sublabel: "orders", group: "backend", note: "Stores orders and their items. It did not change." },
    { id: "queue", kind: "queue", label: "Events", sublabel: "order.created", group: "backend", change: "added", note: "A new queue. It has no parts of its own to show, so it cannot be entered.", data: { retries: 3 } },
    {
      id: "mailer",
      kind: "worker",
      label: "Mailer",
      sublabel: "background worker",
      group: "backend",
      change: "added",
      note: "New: takes events from the queue and sends the email.",
      ref: [{ file: "worker/src/mailer.ts", symbol: "handleOrderCreated" }],
      inside: {
        direction: "down",
        nodes: [
          { id: "consume", kind: "function", label: "handleOrderCreated", change: "added", note: "Reads one event from the queue." },
          { id: "render", kind: "function", label: "renderEmail", change: "added", note: "Fills the template with the order." },
          { id: "template", kind: "file", label: "order-confirmation.html", change: "added", note: "The text of the email." },
          { id: "retry", kind: "function", label: "sendWithRetry", sublabel: "up to 3 times", change: "added", note: "Calls the email service and tries again on failure." },
        ],
        edges: [
          { from: "consume", to: "render", label: "1", change: "added" },
          { from: "render", to: "template", label: "reads", style: "data", change: "added" },
          { from: "consume", to: "retry", label: "2", change: "added" },
        ],
      },
    },
    { id: "provider", kind: "external", label: "Email service", sublabel: "third party", change: "added", note: "The outside service that delivers the email. Its inside is not ours to show." },
  ],
  edges: [
    { from: "customer", to: "web" },
    { from: "web", to: "api", label: "HTTPS" },
    { from: "api", to: "db", label: "INSERT" },
    { from: "api", to: "queue", label: "publish", style: "async", change: "added" },
    { from: "queue", to: "mailer", label: "consume", style: "async", change: "added" },
    { from: "mailer", to: "provider", label: "send", change: "added" },
    { from: "provider", to: "customer", label: "email", style: "data", change: "added" },
  ],
  groups: [{ id: "backend", label: "Backend" }],
  steps: [
    { part: "Overview", say: "This is the checkout path with the new email feature. Click any box: the Orders API and the Mailer open, the others ask what you want to know." },
    { part: "Placing the order", say: "The customer pays. The web shop sends the cart to the Orders API, which saves the order in Postgres.", focus: ["customer", "web", "api", "db"], send: [{ path: ["customer", "web", "api", "db"], label: "order" }], set: { db: { badge: "+1 row" } } },
    { part: "Inside the API", say: "Inside the Orders API the handler validates the cart, saves the order, and then, this is the new line, publishes an event.", open: "api", send: [{ path: ["handler", "publish"], label: "order.created", tone: "event" }], pulse: ["publish"] },
    { part: "Sending the email", say: "The API drops the event into the new queue. The Mailer, also new, picks it up.", open: null, focus: ["api", "queue", "mailer"], send: [{ path: ["api", "queue", "mailer"], label: "order.created", tone: "event" }], set: { mailer: { status: "busy" } } },
    { part: "Inside the Mailer", say: "Inside the Mailer the handler renders the email from its template and sends it, trying again when the email service fails.", open: "mailer", send: [{ path: ["consume", "render", "template"], label: "order" }, { path: ["consume", "retry"], label: "email" }], pulse: ["retry"] },
    { say: "The email service delivers it, and the customer gets the email a few seconds after paying.", open: null, set: { mailer: { status: "ok" } }, send: [{ path: ["mailer", "provider", "customer"], label: "email", tone: "response" }], pulse: ["customer"] },
  ],
};

export const OWN_SCENES: OwnScene[] = [
  {
    id: "flow/playground/clickable-nodes",
    note: "Every node the work changed and that has parts worth showing (Orders API, Mailer) has an inside, and a click enters it. Every other node, the new queue and the outside email service included, has none: a click selects it and the stand-in for the agent asks what you want to know.",
    scene: CLICKABLE,
  },
];
