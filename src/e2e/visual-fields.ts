import { buildTimeline, type Beat, type Point, type Presentation, type SceneVisual } from "../presentation.js";
import type { Recap } from "../recap.js";

export interface FieldVisual {
  name: string;
  visual: SceneVisual;
  captions: string[];
}

const flow: FieldVisual = {
  name: "flow",
  visual: {
    template: "flow",
    data: {
      title: "Cleaning requests on the server",
      summary: "The form posts to a new route that checks the phone limit before it keeps the request.",
      direction: "right",
      nodes: [
        { id: "form", kind: "client", label: "Request form", sublabel: "landing page", ref: [{ file: "public/index.html" }] },
        {
          id: "api",
          kind: "service",
          label: "POST /api/requests",
          sublabel: "server.js",
          change: "added",
          ref: [{ file: "server.js", symbol: "handleRequest" }],
          inside: {
            direction: "right",
            nodes: [
              { id: "validate", kind: "function", label: "validateRequest", ref: [{ file: "server.js", symbol: "validateRequest" }] },
              { id: "limit", kind: "function", label: "checkPhoneLimit", note: "Three requests per phone number in 24 hours.", ref: [{ file: "server.js", symbol: "checkPhoneLimit" }] },
              { id: "save", kind: "function", label: "saveRequest", ref: [{ file: "server.js", symbol: "saveRequest" }] },
            ],
            edges: [
              { from: "validate", to: "limit" },
              { from: "limit", to: "save" },
            ],
          },
        },
        { id: "mail", kind: "external", label: "Email to the owner", sublabel: "old way" },
        { id: "store", kind: "database", label: "requests.json", sublabel: "data folder", ref: [{ file: "data/requests.json" }] },
        { id: "admin", kind: "client", label: "Requests page", sublabel: "/requests", hidden: true, change: "added", ref: [{ file: "public/requests.html" }] },
        { id: "counts", kind: "cache", label: "Phone counts", sublabel: "in memory" },
        { id: "log", kind: "file", label: "server.log", sublabel: "one line per request" },
        { id: "thanks", kind: "client", label: "Thank-you message", sublabel: "on the landing page" },
        { id: "owner", kind: "user", label: "Owner", sublabel: "reads the list" },
      ],
      edges: [
        { from: "form", to: "api", label: "POST" },
        { from: "form", to: "mail", label: "mailto", style: "async" },
        { from: "api", to: "store", label: "append" },
        { from: "admin", to: "store", label: "read", hidden: true },
        { from: "api", to: "counts", label: "count" },
        { from: "api", to: "log", label: "write", style: "async" },
        { from: "api", to: "thanks", label: "201", style: "data" },
        { from: "owner", to: "admin", label: "opens" },
      ],
    },
    steps: [
      { part: "Sending", title: "A visitor sends the form", send: [{ path: ["form", "api"], label: "request" }] },
      { camera: ["form", "api"], focus: ["form", "api"], callout: [{ at: "api", text: "New route on the server" }] },
      { open: "api", send: [{ path: ["validate", "limit", "save"], label: "request" }], pulse: ["limit"] },
      { mark: { limit: "added" }, set: { limit: { status: "error", badge: "4th in a day" } }, title: "The fourth request is refused" },
      { part: "Kept", open: null, camera: "all", mark: { mail: "removed" }, send: [{ path: ["api", "store"], label: "saved", tone: "data" }], say: "The request is kept in a file on the server." },
      { show: ["admin", "admin->store"], hide: ["mail", "form->mail"], pulse: ["admin"], send: [{ path: ["admin", "store"], label: "list", tone: "request" }] },
    ],
  },
  captions: ["The form posts", "Zoom to the new route", "Inside the route", "The limit refuses", "Back to the overview", "The requests page appears"],
};

const sequence: FieldVisual = {
  name: "sequence",
  visual: {
    template: "sequence",
    data: {
      title: "A fourth request from one phone",
      summary: "The server counts the requests of a phone number and refuses the fourth one in a day.",
      participants: [
        { id: "visitor", kind: "client", label: "Visitor" },
        { id: "server", kind: "service", label: "server.js", ref: [{ file: "server.js" }] },
        { id: "store", kind: "database", label: "requests.json" },
        { id: "owner", kind: "user", label: "Owner", hidden: true },
      ],
      messages: [
        { id: "send", from: "visitor", to: "server", label: "POST /api/requests" },
        { id: "count", from: "server", to: "store", label: "count by phone", change: "added" },
        { id: "three", from: "store", to: "server", label: "3 today", style: "reply" },
        { id: "refuse", from: "server", to: "visitor", label: "429 too many", style: "reply", change: "added" },
        { id: "notify", from: "server", to: "owner", label: "new request", style: "async" },
      ],
    },
    steps: [
      { part: "Asking", at: "send", title: "The visitor sends again" },
      { at: "three", camera: ["server", "store"], focus: ["count", "three"], callout: [{ at: "count", text: "Counted per phone" }] },
      { at: "refuse", camera: "all", mark: { refuse: "added" }, set: { server: { status: "error", badge: "limit" } }, pulse: ["refuse"] },
      { part: "Owner", show: ["owner"], at: "end", set: { server: { status: null, badge: null } }, say: "Requests that pass reach the owner." },
      { hide: ["owner"], mark: { refuse: "none" }, at: "refuse" },
    ],
  },
  captions: ["The visitor sends", "Zoom on the count", "The fourth is refused", "The owner hears of it", "Back without the owner"],
};

const pipeline: FieldVisual = {
  name: "pipeline",
  visual: {
    template: "pipeline",
    data: {
      title: "What happens to one request",
      summary: "A request is checked, counted and kept before the visitor sees the thank-you message.",
      item: "Request",
      lanes: [
        { id: "browser", label: "Browser" },
        { id: "backend", label: "Server" },
      ],
      stages: [
        { id: "fill", label: "Fill the form", lane: "browser" },
        { id: "check", label: "Check the fields", lane: "browser", ref: [{ file: "public/form.js" }] },
        { id: "count", label: "Count by phone", lane: "backend", change: "added", ref: [{ file: "server.js", symbol: "checkPhoneLimit" }] },
        { id: "keep", label: "Keep the request", lane: "backend" },
        { id: "thanks", label: "Show thank-you", lane: "browser" },
      ],
    },
    steps: [
      { part: "Browser", at: "fill", title: "The visitor fills the form" },
      { at: "check", camera: ["fill", "check"], focus: ["check"], callout: [{ at: "check", text: "Phone and date are required" }] },
      { part: "Server", at: "count", camera: "all", mark: { count: "added" }, pulse: ["count"], set: { count: { badge: "1 of 3" } } },
      { at: "keep", set: { count: { badge: null }, check: { status: "off" } }, say: "The request is kept." },
      { at: "end", set: { check: { status: null } }, mark: { thanks: "added" } },
    ],
  },
  captions: ["Filling the form", "Zoom on the check", "The new count", "Kept on the server", "The thank-you appears"],
};

const table: FieldVisual = {
  name: "table",
  visual: {
    template: "table",
    data: {
      title: "Requests kept on the server",
      summary: "Each request becomes one row; the fourth from one phone in a day is refused.",
      tables: [
        {
          id: "requests",
          label: "requests.json",
          ref: [{ file: "data/requests.json" }],
          columns: [
            { id: "phone", label: "phone" },
            { id: "date", label: "date" },
            { id: "service", label: "service" },
          ],
          rows: [
            { id: "r1", cells: { phone: "555-0101", date: "2026-11-28", service: "Deep clean" } },
            { id: "r2", cells: { phone: "555-0101", date: "2026-11-28", service: "Windows" } },
            { id: "r3", cells: { phone: "555-0199", date: "2026-11-29", service: "Standard" } },
          ],
        },
        {
          id: "refused",
          label: "refused today",
          hidden: true,
          change: "added",
          columns: [
            { id: "phone", label: "phone" },
            { id: "reason", label: "reason" },
          ],
          rows: [],
        },
      ],
    },
    steps: [
      { part: "Kept", title: "Three requests so far", focus: ["requests"] },
      { apply: [{ table: "requests", insert: { id: "r4", cells: { phone: "555-0101", date: "2026-11-28", service: "Oven" } } }], camera: ["requests#r4"], pulse: ["requests#r4"], callout: [{ at: "requests#r4", text: "Third from this phone" }] },
      { apply: [{ table: "requests", update: "r3", cells: { service: "Deep clean" } }], camera: "all", mark: { "requests#r4": "none" } },
      { part: "Refused", show: ["refused"], apply: [{ table: "refused", insert: { id: "x1", cells: { phone: "555-0101", reason: "limit of 3" } } }], set: { refused: { badge: "1" } }, say: "The fourth is refused." },
      { hide: ["refused"], apply: [{ table: "requests", delete: "r2" }], mark: { "requests.service": "changed" } },
    ],
  },
  captions: ["Three rows", "A row is added", "A row changes", "The refused table", "A row is deleted"],
};

const anatomy: FieldVisual = {
  name: "anatomy",
  visual: {
    template: "anatomy",
    data: {
      title: "A pool next to an uncertain token keeps its liquidity",
      summary: "One side of the pool is priced and the other is uncertain, so its liquidity cannot be computed and the pool keeps the value it had.",
      whole: { id: "pool", label: "Pool 0xab…12", sublabel: "V3, 0.05 %", note: "One pool between wrapped BNB and the token X, as the liquidity pass reads it." },
      captions: { amount: "reserve", price: "price", value: "value" },
      parts: [
        { id: "a", label: "WBNB side", amount: "1,204", price: "$612", value: "$737k" },
        { id: "b", label: "X side", amount: "3.1M", price: "?", value: "?", note: "X is uncertain on this pass: the only pool that priced it failed to read." },
      ],
      rule: {
        id: "rule",
        label: "liquidity = Σ priced sides",
        terms: [{ sym: "L" }, "=", { id: "va", sym: "V", sub: "A", figure: "a.value" }, "+", { id: "vb", sym: "V", sub: "B", figure: "b.value" }],
      },
      stored: { id: "stored", label: "stored", value: "$1.48M", note: "The liquidity written on the last pass that priced both sides." },
      total: { id: "total", label: "new", value: "?" },
      threshold: { id: "floor", label: "floor", op: ">=", value: "$50" },
      decision: {
        id: "decision",
        label: "write",
        outcomes: [
          { id: "skip", label: "skip write", sublabel: "keep stored" },
          { id: "write", label: "write new value" },
        ],
      },
      ghosts: [{ id: "zero", of: "decision", label: "written as $0", sublabel: "drops out of routing", hidden: true }],
    },
    steps: [
      { part: "Uncertain side", title: "One side has no price", say: "Open one pool next to the uncertain token. It has two sides: wrapped BNB, and the token X.", set: { a: { status: "ok", badge: "priced" }, b: { badge: "uncertain" } }, camera: "all" },
      { say: "The wrapped BNB side has a price, so its value is known.", focus: ["a"], pulse: ["a.value"] },
      { say: "The X side has no trusted price on this pass, so its value is unknown.", focus: ["b"], callout: [{ at: "b.price", text: "its only price source failed to read" }] },
      { say: "The liquidity is the sum of the priced sides, and one of them is unknown.", evaluate: { rule: true }, focus: ["rule", "total"] },
      { say: "So the pool skips the write and keeps the liquidity it had.", decide: { decision: "skip" }, set: { floor: { status: "off" } }, focus: ["decision", "stored"] },
      { say: "Without that rule, the unknown side would count as zero.", show: ["zero"], focus: ["decision", "zero"] },
      { part: "A later pass", say: "A later pass prices X, and the pool is written again.", hide: ["zero"], figures: { "b.price": "$0.41", "b.value": "$1.27M", total: "$2.01M" }, decide: { decision: "write" }, set: { floor: { status: null } }, mark: { b: "changed" }, camera: ["b", "total"] },
    ],
  },
  captions: ["Two sides", "The priced side", "The uncertain side", "The rule cannot add up", "The write is skipped", "What zero would do", "A later pass"],
};

const branchMap: FieldVisual = {
  name: "branch-map",
  visual: {
    template: "branch-map",
    data: {
      title: "Where the sync fixes stand",
      summary: "The fixes are commits on a local branch that forks from the merge of the new design. Main has gained eight commits since; the branch is not pushed and needs a rebase.",
      branches: [
        {
          id: "main",
          label: "main",
          commits: [
            { id: "design", sha: "3fa91c2", label: "design merged", note: "The new sync design, merged on 26 Nov. Its skip rule runs in production." },
            { id: "main-more", count: 7, hidden: true },
            { id: "reorg-fix", sha: "7c0d2e9", label: "reorg fix", hidden: true },
          ],
        },
        {
          id: "fixes",
          label: "fix/sync-failures",
          sublabel: "local, 26–27 Nov",
          base: "design",
          hidden: true,
          note: "Exists only on this server: no remote branch has these commits.",
          commits: [
            { id: "fx-tests", sha: "a81f2c4" },
            { id: "fx-carry", sha: "b27d9e1", label: "own failures" },
            { id: "fx-empty", sha: "c4e0a77", label: "empty reads" },
            { id: "fx-rest", count: 3 },
          ],
        },
      ],
      chips: [
        { id: "unpushed", branch: "fixes", label: "not pushed", hidden: true },
        { id: "rebase", branch: "fixes", label: "needs rebase", tone: "strong", hidden: true, note: "Main gained eight commits after the fork, and two of them touch the same files." },
      ],
      brackets: [
        { id: "in-prod", branch: "main", from: "design", to: "design", label: "skip rule, in production" },
        { id: "the-fixes", branch: "fixes", from: "fx-carry", to: "fx-empty", label: "the two fixes", hidden: true },
      ],
    },
    steps: [
      { part: "Main", title: "Where the sync fixes stand", say: "Main took in the new sync design on the twenty-sixth.", focus: ["design", "in-prod"] },
      { say: "Since then, six commits went onto one local branch on this server.", show: ["fixes"], camera: ["design", "fixes"], focus: ["fixes"] },
      { part: "Main moved on", say: "Main moved on too: eight new commits, so the branch is eight behind.", show: ["main-more", "reorg-fix"], focus: ["main-more", "reorg-fix"], pulse: ["reorg-fix"] },
      { say: "The branch is not pushed, and it needs a rebase before anyone can review it.", show: ["unpushed", "rebase"], callout: [{ at: "rebase", text: "Two of the eight touch the same files" }] },
      { say: "Two of the commits fix how the skip rule went wrong.", show: ["the-fixes"], mark: { "fx-carry": "added", "fx-empty": "added" }, focus: ["the-fixes"] },
      { say: "None of it was built, tested or deployed from this thread.", hide: ["the-fixes"], set: { fixes: { badge: "not built" } }, camera: "all", callout: [{ at: "fixes", text: "Not built, not tested" }] },
    ],
  },
  captions: ["Main", "The local branch", "Main moved on", "Not pushed", "The two fixes", "Nothing was built"],
};

const chart: FieldVisual = {
  name: "chart",
  visual: {
    template: "chart",
    data: {
      title: "The orders API answers four times faster",
      summary: "An index on orders and a cache for search brought every endpoint under the 300 ms target.",
      tiles: [
        { id: "p95", label: "p95, all endpoints", value: 210, unit: "ms", before: 820, better: "lower", hidden: true, note: "The 95th percentile of response time over one day of traffic." },
        { id: "timeouts", label: "Timeouts per day", value: 3, before: 41, better: "lower", hidden: true },
      ],
      plot: {
        id: "latency",
        label: "p95 by endpoint",
        kind: "bar",
        horizontal: true,
        delta: true,
        unit: "ms",
        note: "Measured in production, one day before and one day after the deploy.",
        categories: [
          { id: "list", label: "GET /orders", ref: [{ file: "api/src/routes/orders.ts", symbol: "listOrders" }] },
          { id: "item", label: "GET /orders/:id" },
          { id: "search", label: "GET /orders/search", change: "changed", note: "Now answered from a cache for repeated queries.", ref: [{ file: "api/src/routes/search.ts", symbol: "searchOrders" }] },
        ],
        series: [
          { id: "old", label: "Before", role: "before", values: { list: 820, item: 340, search: 1450 } },
          { id: "new", label: "After", role: "after", hidden: true, change: "added", values: { list: 140, item: 120, search: 180 } },
        ],
        thresholds: [{ id: "slo", label: "target 300 ms", value: 300, note: "The response time the team promised for 95 % of requests." }],
      },
    },
    steps: [
      { part: "Before", say: "These are the response times of the orders API over one day before the change.", focus: ["old"] },
      { say: "Two endpoints are far over the target of 300 milliseconds: the order list and the search.", set: { "old.list": { status: "error" }, "old.search": { status: "error" } }, callout: [{ at: "old.search", text: "Scans every order of the shop" }], pulse: ["slo"] },
      { part: "After", title: "Every endpoint under the target", say: "After the change, every endpoint is under the target.", show: ["new"], set: { "old.list": { status: null }, "old.search": { status: null } }, mark: { "new.list": "added" }, focus: ["new", "list"] },
      { say: "Over the whole API, the slowest five percent of requests now take 210 milliseconds instead of 820, and timeouts almost vanished.", show: ["p95", "timeouts"], focus: ["p95", "timeouts"], camera: "all" },
      { part: "A day later", say: "One day later the search was measured again with an empty cache, right after a deploy. It took 260 milliseconds, still under the target.", values: { "new.search": 260, p95: 230 }, callout: [{ at: "new.search", text: "Cold cache after a deploy" }], camera: ["new.search"] },
      { say: "Once the cache warmed up, the search was back at 180 milliseconds.", values: { "new.search": null, p95: null }, set: { "new.search": { status: "ok" } }, hide: ["timeouts"], camera: "all" },
    ],
  },
  captions: ["The old times", "Two are over the target", "The new times", "The whole API", "A cold cache", "The cache is warm"],
};

const checklist: FieldVisual = {
  name: "checklist",
  visual: {
    template: "checklist",
    data: {
      title: "Order emails: what was asked and what was done",
      summary: "Five things were asked for the order emails. Two are done, one was done differently by agreement, one is partly done, and one is not done.",
      asks: [
        { id: "email", label: "Send a confirmation email", note: "From the first message of the chat: every order should get an email." },
        { id: "fast", label: "Keep checkout fast", details: ["Checkout must not wait for the email"] },
        { id: "provider", label: "Use SendGrid", outcome: "A provider interface, agreed; SendGrid first" },
        { id: "tests", label: "Tests for the new flow", details: ["From the order to the email"], outcome: "Unit tests added, no end-to-end test" },
        { id: "unsubscribe", label: "Unsubscribe link", details: ["In every email"], outcome: "Needs a settings page the shop does not have" },
      ],
      work: [
        { id: "queue", label: "Events queue", answers: ["fast", "email"], hidden: true, ref: [{ file: "api/src/orders/events.ts", symbol: "publishOrderCreated" }] },
        { id: "worker", label: "Mailer worker", details: ["Three attempts with backoff"], answers: ["email"], hidden: true, ref: [{ file: "worker/src/mailer.ts", symbol: "sendConfirmation" }] },
        { id: "iface", label: "Email provider interface", answers: ["provider"], hidden: true, ref: [{ file: "worker/src/provider.ts", symbol: "EmailProvider" }] },
        { id: "unit", label: "Unit tests", details: ["14 new tests, all passing"], answers: ["tests"], hidden: true, ref: [{ file: "worker/src/mailer.test.ts" }] },
      ],
      risks: [
        { id: "twice", label: "A retry may send twice", level: "medium", details: ["If the provider times out after sending"], about: ["worker"], hidden: true },
        { id: "quota", label: "SendGrid daily quota", level: "low", details: ["100 000 emails a day on the current plan"], about: ["iface"], hidden: true },
      ],
    },
    steps: [
      { part: "What was asked", say: "Here is what was asked for the order emails: five things in all. None of them is checked yet." },
      { part: "What was done", say: "The confirmation email is sent by a new mailer worker, which reads orders from a new events queue.", show: ["queue", "worker"], check: { email: "done" }, focus: ["email", "queue", "worker"] },
      { say: "Checkout stays fast, because the API only drops a message into the queue and answers at once.", check: { fast: "done" }, focus: ["fast", "queue"], callout: [{ at: "fast->queue", text: "The API does not wait for the email" }] },
      { title: "Changed on the way", say: "SendGrid was asked for. With your agreement the code talks to a small provider interface instead, and SendGrid is its first provider.", show: ["iface"], check: { provider: "changed" }, set: { provider: { badge: "agreed" } }, focus: ["provider", "iface"] },
      { say: "Unit tests were added, but there is no end-to-end test yet. The unsubscribe link is not done: it needs a settings page that the shop does not have.", show: ["unit"], check: { tests: "partly", unsubscribe: "not-done" }, mark: { unit: "added" }, focus: ["tests", "unit", "unsubscribe"], pulse: ["unsubscribe"] },
      { part: "Open risks", say: "Two risks remain. A retry after a timeout may send the same email twice, and the SendGrid plan caps the emails per day.", show: ["twice", "quota"], camera: ["twice", "quota"], focus: ["twice", "quota"] },
      { say: "The daily cap is far above the shop's volume, so only the double send needs work.", hide: ["quota"], camera: "all", focus: ["twice"] },
    ],
  },
  captions: ["What was asked", "The email", "Checkout stays fast", "SendGrid, by agreement", "Tests and the unsubscribe link", "Two risks", "One risk left"],
};

const formula: FieldVisual = {
  name: "formula",
  visual: {
    template: "formula",
    data: {
      title: "A day of replay, counted in blocks",
      summary: "The replay cap after a restart was a day of blocks at an assumed two seconds a block, which on Base covers only 2.4 hours.",
      align: "equals",
      lines: [
        {
          id: "cap",
          label: "the cap",
          note: "How many blocks the indexer replays after a restart, at most.",
          terms: [
            { sym: "W" },
            "=",
            { num: [{ text: "24", unit: "h" }, "×", { text: "3,600", unit: "s/h" }], den: [{ id: "tb", sym: "t", sub: "block", unit: "s", note: "The block time the cap assumed for every chain." }] },
            { id: "cap-result", terms: ["=", { text: "43,200", unit: "blocks" }], result: true, hidden: true },
          ],
        },
        {
          id: "base",
          label: "on Base",
          hidden: true,
          terms: [{ text: "43,200", unit: "blocks" }, "×", { id: "real", text: "0.2", unit: "s", note: "Base makes a block about every fifth of a second." }, "=", { text: "8,640", unit: "s" }, { id: "base-result", terms: ["≈", { text: "2.4", unit: "h" }], result: true, hidden: true }],
        },
        { id: "fix", label: "fixed, on Base", hidden: true, change: "added", note: "The window is now measured in block time, so its length in blocks follows the chain.", terms: [{ sym: "W" }, "=", { text: "24", unit: "h" }, { id: "fix-result", terms: ["=", { text: "432,000", unit: "blocks" }], result: true }] },
      ],
    },
    steps: [
      { part: "The cap", title: "A day divided by a block", say: "After a restart, the indexer replays a window of recent blocks. The cap on that window is one day divided by the time one block takes.", focus: ["cap"] },
      { say: "The code assumed two seconds a block, which makes the cap forty-three thousand two hundred blocks.", put: { tb: 2 }, show: ["cap-result"], pulse: ["tb"] },
      { say: "Base makes a block every fifth of a second, so those blocks last eight thousand six hundred and forty seconds.", show: ["base"], strike: { tb: true }, focus: ["base", "tb"], callout: [{ at: "real", text: "Base: 0.2 s a block" }] },
      { say: "That is two point four hours of Base, not a day.", show: ["base-result"], set: { base: { badge: "2.4 h" } }, pulse: ["base-result"] },
      { part: "After", say: "Now the window is a day of block time, which on Base is four hundred and thirty-two thousand blocks.", hide: ["base-result"], show: ["fix"], mark: { cap: "removed" }, camera: ["fix"] },
    ],
  },
  captions: ["A day divided by a block", "Two seconds a block", "Base is faster", "Only 2.4 hours", "The fixed window"],
};

const range: FieldVisual = {
  name: "range",
  visual: {
    template: "range",
    data: {
      title: "A pool with no liquidity at its price still holds tokens",
      summary: "The price sits in a gap between ranges, so the active liquidity is zero; the largest swap each way shows what the pool really holds.",
      plot: {
        id: "ticks",
        label: "Liquidity by price range",
        note: "Liquidity of the positions of one pool, summed per range of price ticks.",
        axis: { label: "price tick", from: -120, to: 120 },
        quantity: { label: "liquidity" },
        bands: [
          { id: "b1", from: -120, to: -80, value: 1.4 },
          { id: "b2", from: -80, to: -40, value: 3.8 },
          { id: "b3", from: -40, to: -10, value: 1.2 },
          { id: "b4", from: 20, to: 55, value: 2.2 },
          { id: "b5", from: 55, to: 90, value: 3.1 },
          { id: "b6", from: 90, to: 120, value: 1 },
        ],
        cursor: { at: -20, label: "current price" },
        sides: { below: "holds token1", above: "holds token0" },
        active: "active liquidity",
      },
      tiles: [
        { id: "t0", label: "token0 out", value: 41.7, unit: "token0", hidden: true, note: "What the largest swap that sells token1 into the pool takes out." },
        { id: "t1", label: "token1 out", value: 12.9, unit: "token1", hidden: true, note: "What the largest swap that sells token0 into the pool takes out." },
        { id: "sum0", label: "token0 by ticks", value: 41.703, unit: "token0", hidden: true, note: "Token0 summed over the ranges above the price, from the ticks." },
      ],
      comparisons: [{ id: "match0", label: "matches the tick sum", a: "t0", b: "sum0", within: 0.01, hidden: true }],
      ghosts: [{ id: "frozen", of: "t0", label: "row frozen", sublabel: "value from August", hidden: true }],
    },
    steps: [
      { part: "The gap", title: "Liquidity sits in price ranges", say: "In this kind of pool, liquidity sits in price ranges. The price is inside one of them, and that range's liquidity is what a swap meets first.", focus: ["ticks"] },
      { say: "When the price moves past the last range below it, it sits in a gap, and the liquidity active at the price is zero.", cursor: 5, callout: [{ at: "ticks", text: "No range holds the price" }] },
      { part: "Before", say: "The old reader saw zero liquidity at the price, treated the pool as a failed read, and left its row at its value from August.", set: { ticks: { badge: "frozen" } } },
      { part: "After", say: "Now the reader asks for the largest swap in each direction. One takes out all the token0 above the price: forty-one point seven.", set: { ticks: { badge: null } }, show: ["t0"], drain: { above: "t0" }, camera: ["t0"] },
      { say: "The other takes out the token1 below it: twelve point nine.", show: ["t1"], drain: { below: "t1" } },
      { say: "The token0 it took out matches the sum over the ranges within a hundredth of a percent.", show: ["sum0", "match0"], mark: { match0: "added" }, pulse: ["t0"], focus: ["t0", "sum0", "match0"], camera: "all" },
      { say: "Without this, the row would still show its value from August.", show: ["frozen"], focus: ["t0", "frozen"] },
      { say: "These two amounts are the pool's reserves now, written on every pass.", hide: ["frozen"], focus: ["t0", "t1"] },
    ],
  },
  captions: ["Liquidity in ranges", "The price is in a gap", "The old reader froze the row", "Token0 above the price", "Token1 below the price", "The tick sum matches", "The frozen row", "The reserves, every pass"],
};

const ruler: FieldVisual = {
  name: "ruler",
  visual: {
    template: "ruler",
    data: {
      title: "A day counted in blocks is 2.4 hours on a fast chain",
      summary: "The replay window was 43,200 blocks, a day at 2 s per block. At 0.2 s per block it covers 2.4 hours, so a restart skipped the blocks between its saved cursor and the window.",
      reference: { id: "time", label: "Time before the restart", unit: "h", subunit: { unit: "min", per: 60 }, from: -24, to: 0, tick: 6 },
      derived: { id: "blocks", label: "Block height", unit: "blocks", align: { reference: 0, derived: 62655732 }, note: "Block 62,655,732 was the head of the chain when the service restarted." },
      rates: [
        { id: "assumed", label: "2 s per block", reference: 1, derived: 1800, note: "The block time the window size was computed with: 24 h × 3,600 / 2 s = 43,200 blocks." },
        { id: "actual", label: "0.2 s per block", reference: 1, derived: 18000, note: "The block time of this chain now." },
      ],
      windows: [
        { id: "replay", label: "replay window", scale: "blocks", from: 62612532, to: 62655732, note: "On a restart, the service replays the last 43,200 blocks.", ref: [{ file: "sync/replay.go", symbol: "replayWindowBlocks" }] },
        { id: "replay-day", label: "replay window, fixed", scale: "time", from: -24, to: 0, hidden: true, change: "added", note: "The window is now a day of block time, converted with the chain's real block time." },
      ],
      pins: [
        { id: "cursor", label: "saved cursor", scale: "blocks", at: 62609346, readout: true, hidden: true, note: "The last block the service had processed before it stopped." },
        { id: "start", label: "replay start", scale: "blocks", at: 62612532, hidden: true },
        { id: "day-start", label: "replay start, fixed", scale: "time", at: -24, readout: true, hidden: true, change: "added" },
      ],
      gaps: [{ id: "skipped", label: "skipped", from: "cursor", to: "start", hidden: true, note: "Blocks after the saved cursor and before the replay start: neither the old run nor the replay read them." }],
    },
    steps: [
      { part: "Before", title: "A window of 43,200 blocks", say: "The replay window was set as forty-three thousand two hundred blocks: one day, if a block takes two seconds.", focus: ["replay"] },
      { say: "This chain now makes a block every fifth of a second, so the same blocks cover only two point four hours.", rate: "actual", pulse: ["replay"] },
      { say: "A restart reads its saved cursor, about two and a half hours old, but replays only from the start of the window.", show: ["cursor", "start", "skipped"], set: { skipped: { status: "error" } }, camera: ["cursor", "start", "skipped"] },
      { say: "The blocks between them, about ten and a half minutes of events, are never read.", focus: ["skipped"], callout: [{ at: "skipped", text: "Not read by the old run, not replayed" }] },
      { say: "A restart five minutes later finds the cursor further on, and the gap is smaller, but it is still there.", place: { cursor: { at: 62610846 } }, pulse: ["cursor"] },
      { part: "After", say: "The fix counts the window in time: a full day back, whatever the block time.", show: ["replay-day"], mark: { replay: "removed" }, camera: "all", focus: ["replay-day"] },
      { say: "Replay now starts a day back, long before the saved cursor, so no block is skipped.", show: ["day-start"], hide: ["start", "skipped"], focus: ["day-start", "cursor"] },
    ],
  },
  captions: ["The window in blocks", "A faster chain", "The cursor and the start", "The skipped blocks", "A later restart", "The window in time", "Nothing is skipped"],
};

const states: FieldVisual = {
  name: "states",
  visual: {
    template: "states",
    data: {
      title: "A failed payment no longer cancels the order",
      summary: "Orders get a new state for a failed charge, and the charge is retried up to three times before the order is cancelled.",
      direction: "right",
      item: "Order",
      start: "created",
      states: [
        { id: "created", label: "Created", sublabel: "created", note: "The cart became an order at checkout. Nothing is charged yet.", ref: [{ file: "api/src/orders/status.ts", line: 3, symbol: "OrderStatus" }] },
        { id: "pending", label: "Awaiting payment", sublabel: "payment_pending", note: "The order waits for the payment provider to confirm the charge." },
        { id: "failed", label: "Payment failed", sublabel: "payment_failed", change: "added", hidden: true, note: "New state: the charge was declined or timed out. The order is kept and the charge is tried again later.", data: { "max attempts": 3, backoff: "1, 4, 16 min" } },
        { id: "paid", label: "Paid", sublabel: "paid", final: true },
        { id: "cancelled", label: "Cancelled", sublabel: "cancelled", final: true, note: "The order ends without a charge, and the customer is told by email." },
      ],
      transitions: [
        { from: "created", to: "pending", label: "checkout" },
        { from: "pending", to: "paid", label: "charge ok" },
        { id: "old-cancel", from: "pending", to: "cancelled", label: "charge failed", note: "Before this work, any failed charge cancelled the order at once." },
        { from: "pending", to: "failed", label: "charge failed", change: "added", hidden: true, ref: [{ file: "api/src/payments/webhook.ts", symbol: "onChargeFailed" }] },
        { id: "retry", from: "failed", to: "pending", label: "retry later", change: "added", hidden: true, note: "A worker charges the card again after a growing pause." },
        { id: "give-up", from: "failed", to: "cancelled", label: "third failure", change: "added", hidden: true },
      ],
    },
    steps: [
      { part: "Before", say: "This is the life of an order. It is created at checkout, waits for the payment, and is then paid, or cancelled." },
      { say: "An order is created when the customer checks out.", at: "created", pulse: ["created"] },
      { say: "It moves on and waits for the payment provider to confirm the charge.", at: "pending", set: { pending: { badge: "charging" } } },
      { say: "Before this work, a single failed charge cancelled the order for good.", via: ["old-cancel"], set: { pending: { badge: null }, cancelled: { status: "error" } }, callout: [{ at: "old-cancel", text: "One declined card ended the order" }] },
      { part: "After", title: "A new state for failed charges", say: "This work adds a new state, Payment failed. Let us follow the same order again from the payment.", show: ["failed", "pending->failed", "retry", "give-up"], mark: { "old-cancel": "removed" }, set: { cancelled: { status: null } }, at: "pending", focus: ["failed", "pending->failed", "retry", "give-up"] },
      { say: "The card is declined. The order moves to Payment failed, waits a minute, and the worker charges the card again.", via: ["pending->failed", "retry"], tag: "retry 1", pulse: ["failed"], callout: [{ at: "retry", text: "Waits 1, then 4, then 16 minutes" }] },
      { say: "The second attempt goes through, and the order is paid as if nothing had happened.", at: "paid", tag: null, set: { paid: { status: "ok" } }, pulse: ["paid"] },
      { part: "Giving up", title: "Another order, three failures", say: "Now take an order whose card keeps failing. After its third attempt it is still in Payment failed.", at: "failed", tag: "attempt 3", set: { paid: { status: null } }, camera: ["pending", "failed", "cancelled"] },
      { say: "The third failure cancels the order. Only then is the customer told, by email.", via: ["give-up"], set: { cancelled: { status: "error" } }, hide: ["old-cancel"], camera: "all" },
    ],
  },
  captions: ["The life of an order", "Created", "Awaiting payment", "One failure cancelled it", "The new state", "A retry", "Paid", "Three failures", "Cancelled, and the customer is told"],
};

const thresholdRails: FieldVisual = {
  name: "threshold-rails",
  visual: {
    template: "threshold-rails",
    data: {
      title: "One failed read no longer costs a price source its standing",
      summary: "A pool qualifies as a price source at $100k of known-side liquidity and stays one at $50k; a failed read used to reset that, so the next pass judged it as new.",
      illustrative: true,
      x: { label: "pass" },
      y: { label: "known-side liquidity", unit: "k$" },
      better: "higher",
      rails: [
        { id: "enter", role: "enter", label: "enter", value: 100, note: "A pool that was not a source needs this much on its known side." },
        { id: "stay", role: "stay", label: "stay", value: 50, note: "A pool that qualified on the pass before needs this much." },
      ],
      standing: { in: "source", out: "not a source", start: "out" },
      carry: false,
      iterations: [
        { id: "n0", label: "N", value: 130 },
        { id: "n1", label: "N+1", failed: "read failed" },
        { id: "n2", label: "N+2", value: 72 },
        { id: "n3", label: "N+3", value: 81 },
      ],
      ghosts: [{ id: "lost", of: "n2", label: "token unpriced", sublabel: "its pools written down", hidden: true }],
    },
    steps: [
      { title: "Two thresholds", say: "A pool can price a token only while its known side is deep enough: a hundred thousand dollars to become a price source, fifty thousand to stay one.", focus: ["enter", "stay"], camera: "all" },
      { part: "Before", say: "On pass N its known side holds a hundred and thirty thousand, so it becomes a source.", upto: "n0", pulse: ["n0"] },
      { say: "On the next pass, reading the pool fails. The old code dropped its standing with the failed read.", upto: "n1" },
      { say: "So on pass N plus two it was judged as a new source: seventy-two thousand is under a hundred thousand, and the token lost its price.", upto: "n2", set: { n2: { badge: "unpriced" } }, mark: { n2: "removed" }, callout: [{ at: "n1", text: "The failed read dropped the standing" }] },
      { part: "After", say: "The fix keeps the standing through a failed read.", carry: true, upto: "n0", set: { n2: { badge: null } }, mark: { n2: "none" } },
      { say: "So pass N plus two is judged against fifty thousand, and seventy-two thousand keeps the token priced.", upto: "n2", camera: ["stay", "n2"] },
      { say: "Before the fix, this is where the token lost its price and its pools were written down.", show: ["lost"], focus: ["n2", "lost"] },
      { say: "On the next pass it is still a source, at eighty-one thousand.", hide: ["lost"], upto: "end", camera: "all" },
    ],
  },
  captions: ["Two thresholds", "Pass N", "A failed read", "Judged as new", "The standing is kept", "Judged against stay", "What would have happened", "Still a source"],
};

const timeline: FieldVisual = {
  name: "timeline",
  visual: {
    template: "timeline",
    data: {
      title: "The dashboard loads its data in parallel",
      summary: "The three requests of the dashboard used to run one after another. They now start together, and the first paint moves from 900 to 480 ms.",
      unit: "ms",
      lanes: [
        { id: "me", label: "GET /me", sublabel: "user and settings", ref: [{ file: "api/src/routes/me.ts" }] },
        { id: "orders", label: "GET /orders", sublabel: "last 20 orders", ref: [{ file: "api/src/routes/orders.ts" }] },
        { id: "stats", label: "GET /stats", sublabel: "totals of the month", ref: [{ file: "api/src/routes/stats.ts" }] },
        { id: "render", label: "Render", sublabel: "in the browser" },
      ],
      spans: [
        { id: "me-call", lane: "me", label: "user", start: 0, end: 120, note: "Loads the user. Nothing else needs it, but the old code waited for it." },
        { id: "orders-call", lane: "orders", label: "orders", start: 120, end: 420 },
        { id: "stats-call", lane: "stats", label: "stats", start: 420, end: 780, note: "Sums the orders of the month. The slowest of the three.", data: { "rows scanned": 48000 } },
        { id: "render-call", lane: "render", label: "render", start: 780, end: 900, ref: [{ file: "web/src/dashboard/Dashboard.tsx", symbol: "Dashboard" }] },
      ],
      events: [
        { id: "paint", lane: "render", label: "first paint", time: 900 },
        { id: "budget", label: "budget 500 ms", time: 500, note: "The page should paint within half a second on a normal connection." },
        { id: "was", lane: "render", label: "was 900 ms", time: 900, hidden: true },
      ],
    },
    steps: [
      { part: "Before", say: "This is how the dashboard loaded before the change. Each request waited for the one before it to finish." },
      { say: "At 420 milliseconds the user and the orders have arrived, but the stats request has only just started.", now: 420, focus: ["orders-call", "stats-call"] },
      { say: "The page can paint only at 900 milliseconds, well past the budget of half a second.", now: 900, set: { budget: { status: "error" } }, callout: [{ at: "paint", text: "900 ms, budget 500 ms" }], pulse: ["paint"] },
      { part: "The fix", say: "The fix starts the three requests together, because none of them needs the answer of another. The clock goes back to zero.", now: 0, times: { "orders-call": { start: 0, end: 300 }, "stats-call": { start: 0, end: 360 }, "render-call": { start: 360, end: 480 }, paint: { time: 480 } }, show: ["was"], mark: { "orders-call": "changed", "stats-call": "changed" }, callout: [{ at: "stats-call", text: "Started together with Promise.all" }], focus: ["me-call", "orders-call", "stats-call"] },
      { title: "From 900 to 480 ms", say: "Now the slowest request decides when the page can render. It paints at 480 milliseconds, inside the budget.", now: 480, set: { budget: { status: "ok" } }, pulse: ["paint"] },
      { part: "What is left", say: "The stats request is now the whole wait. It is the next thing to make faster.", hide: ["was"], now: null, set: { "stats-call": { badge: "slowest" } }, focus: ["stats-call"], camera: ["stats-call"] },
    ],
  },
  captions: ["One after another", "Stats has just started", "The paint is late", "Started together", "Inside the budget", "Stats is the wait"],
};

const tree: FieldVisual = {
  name: "tree",
  visual: {
    template: "tree",
    data: {
      title: "The files of the refunds change",
      summary: "Six files in four folders: a new refund service, a new route, a migration and its test, and one file deleted.",
      look: "list",
      nodes: [
        {
          id: "src",
          kind: "folder",
          label: "src",
          children: [
            {
              id: "billing",
              kind: "folder",
              label: "billing",
              sublabel: "payments and invoices",
              children: [
                { id: "refunds-ts", kind: "file", label: "refunds.ts", sublabel: "new refund service", change: "added", ref: [{ file: "src/billing/refunds.ts" }], note: "Checks that a refund does not exceed what was paid, stores it and updates the order's total." },
                { id: "invoice-ts", kind: "file", label: "invoice.ts", sublabel: "lists refunds on the invoice", change: "changed", ref: [{ file: "src/billing/invoice.ts", line: 41 }] },
                { id: "credit-note-ts", kind: "file", label: "credit-note.ts", sublabel: "replaced by refunds", ref: [{ file: "src/billing/credit-note.ts" }], note: "Issued credit notes by hand. Refunds make it unnecessary." },
              ],
            },
            { id: "api", kind: "folder", label: "api", children: [{ id: "routes-ts", kind: "file", label: "routes.ts", sublabel: "POST /orders/:id/refunds", change: "changed", ref: [{ file: "src/api/routes.ts", line: 88 }] }] },
            { id: "migrations", kind: "folder", label: "db/migrations", collapsed: true, children: [{ id: "migration-sql", kind: "file", label: "0042_refunds.sql", sublabel: "creates the refunds table", change: "added", ref: [{ file: "src/db/migrations/0042_refunds.sql" }] }] },
            { id: "src-other", label: "41 other files", sublabel: "not touched" },
          ],
        },
        { id: "test", kind: "folder", label: "test", collapsed: true, children: [{ id: "refunds-test", kind: "file", label: "refunds.test.ts", sublabel: "fourteen cases", change: "added", ref: [{ file: "test/refunds.test.ts" }] }] },
        { id: "changelog-md", kind: "file", label: "CHANGELOG.md", sublabel: "one line about refunds", change: "changed", hidden: true },
      ],
    },
    steps: [
      { part: "Overview", title: "Six files changed", say: "This change touches six files; the other files of the project are counted in one line. The numbers next to each file count the lines added and removed.", set: { "refunds-ts": { badge: "+148" }, "invoice-ts": { badge: "+12 −3" }, "credit-note-ts": { badge: "−96" }, "routes-ts": { badge: "+6" }, "migration-sql": { badge: "+31" }, "refunds-test": { badge: "+210" } } },
      { say: "Most of the work is in the billing folder. The new refund service holds every rule about how much can be paid back.", focus: ["billing"], callout: [{ at: "refunds-ts", text: "All refund rules live here now" }] },
      { say: "The old credit note file is deleted, because refunds replace credit notes.", mark: { "credit-note-ts": "removed" }, focus: ["credit-note-ts"], pulse: ["credit-note-ts"], camera: "all" },
      { part: "Database and tests", say: "Opening the migrations folder shows the one migration of this change. It creates the refunds table.", expand: ["migrations"], focus: ["migration-sql"], callout: [{ at: "migration-sql", text: "Runs once, on deploy" }] },
      { say: "The new tests failed at first, on two rounding cases.", expand: ["test"], set: { "refunds-test": { status: "error" } }, focus: ["refunds-test"] },
      { title: "All tests pass", say: "After the fix all fourteen tests pass, and the change log gets its line. Folding the billing folder away leaves the outline of the change.", set: { "refunds-test": { status: "ok" } }, show: ["changelog-md"], collapse: ["billing"] },
      { say: "The change log line is a detail, so it goes again.", hide: ["changelog-md"] },
    ],
  },
  captions: ["Six files changed", "The billing folder", "A file is deleted", "The migration", "The tests fail first", "All tests pass", "The outline"],
};

const graphWalk: FieldVisual = {
  name: "graph-walk",
  visual: {
    template: "graph-walk",
    data: {
      title: "One failed download no longer stops the install",
      summary: "The installer resolves dependencies by walking from the app. A fetch that fails now marks only the packages behind it as unresolved, and the lockfile is still written for the rest.",
      direction: "right",
      directed: true,
      taintLabel: "unresolved",
      queue: { id: "to-resolve", label: "To resolve", visited: "Resolved", note: "Packages with a chosen version whose own dependencies are not resolved yet, next first." },
      nodes: [
        { id: "app", label: "shop-app", seed: true, value: "1.0.0", note: "The project being installed. Its package.json lists two dependencies." },
        { id: "router", label: "router" },
        { id: "http", label: "http-client" },
        {
          id: "json",
          label: "json-parse",
          note: "Asked for by router (^3.1) and by http-client (^3.0). One version must fit both ranges.",
          inside: {
            template: "table",
            tables: [
              {
                id: "json-versions",
                label: "json-parse versions",
                columns: [
                  { id: "version", label: "version" },
                  { id: "fits-31", label: "fits ^3.1" },
                  { id: "fits-30", label: "fits ^3.0" },
                  { id: "picked", label: "picked" },
                ],
                rows: [
                  { id: "v300", cells: { version: "3.0.0", "fits-31": false, "fits-30": true, picked: false } },
                  { id: "v312", cells: { version: "3.1.2", "fits-31": true, "fits-30": true, picked: false } },
                  { id: "v400", cells: { version: "4.0.0", "fits-31": false, "fits-30": false, picked: false } },
                ],
              },
            ],
          },
        },
        {
          id: "tls",
          label: "tls-lib",
          note: "Its metadata could not be fetched, so no version is chosen for it.",
          inside: {
            template: "formula",
            lines: [
              {
                id: "wait",
                label: "install wait",
                terms: [{ sym: "W" }, "=", { id: "tries", sym: "n", note: "The installer retried a failed fetch up to three times." }, "×", { id: "per-try", sym: "t", unit: "s", note: "Each try waits for the registry this long." }, { id: "wait-result", terms: ["=", { text: "90", unit: "s" }], result: true, hidden: true }],
              },
            ],
          },
        },
      ],
      edges: [
        { from: "app", to: "router", label: "^4.2" },
        { from: "app", to: "http", label: "^1.8" },
        { from: "router", to: "json", label: "^3.1" },
        { from: "http", to: "json", label: "^3.0" },
        {
          from: "http",
          to: "tls",
          label: "^0.9",
          note: "The fetch of tls-lib's metadata from the registry.",
          ref: [{ file: "src/install/fetch.ts", line: 112, symbol: "fetchManifest" }],
          inside: {
            template: "anatomy",
            whole: { id: "fetch", label: "tls-lib fetch", sublabel: "registry 503" },
            captions: { amount: "tries", price: "wait", value: "spent" },
            parts: [
              { id: "try1", label: "first try", amount: "1", price: "10 s", value: "10 s" },
              { id: "try2", label: "second try", amount: "1", price: "10 s", value: "?" },
            ],
            rule: { id: "waited", label: "waited = Σ tries", terms: [{ sym: "T" }, "=", { id: "w1", sym: "w", sub: "1", figure: "try1.value" }, "+", { id: "w2", sym: "w", sub: "2", figure: "try2.value" }] },
            total: { id: "spent", label: "waited", value: "?" },
            threshold: { id: "limit", label: "limit", op: "<=", value: "30 s" },
            decision: {
              id: "verdict",
              label: "then",
              outcomes: [
                { id: "unresolved", label: "mark unresolved" },
                { id: "abort", label: "abort install" },
              ],
            },
          },
        },
      ],
      ghosts: [{ id: "ghost-abort", of: "app", label: "whole install fails", hidden: true, note: "Before this change, the first failed fetch aborted the install and no lockfile was written." }],
    },
    steps: [
      { part: "Resolving", say: "The installer resolves shop-app's dependencies by walking from the app itself. Each link is a version range, and each resolved package gets the version it will install.", enqueue: ["app"] },
      { say: "From the app it resolves router and http-client, and queues them.", visit: "app", enqueue: ["router", "http"], write: { router: "4.2.1", http: "1.8.4" } },
      { title: "Two ranges, one version", say: "Both of them need json-parse. The two lookups run at once and write its version; router's finishes first, so 3.1.2 wins and http-client's 3.0.4 is refused.", visit: ["router", "http"], enqueue: ["json"], race: { to: "json", winner: { via: "router->json", value: "3.1.2" }, loser: { via: "http->json", value: "3.0.4" } } },
      { say: "Http-client needs tls-lib, and the registry answers 503.", fail: { "http->tls": "registry 503" }, callout: [{ at: "http->tls", text: "The fetch of the manifest fails" }] },
      { say: "Tls-lib can only be reached through that fetch, so it is marked unresolved.", taint: "spread", focus: ["tls", "http->tls"], set: { tls: { badge: "no version" } }, camera: ["http", "tls"] },
      { part: "Inside", say: "Inside json-parse: the versions the registry lists, and which of them fit the two ranges that ask for it.", open: "json" },
      { say: "3.1.2 is the newest version that fits both ^3.1 and ^3.0, so it is picked.", apply: [{ table: "json-versions", update: "v312", cells: { picked: true } }], focus: ["json-versions#v312"], callout: [{ at: "json-versions#v312", text: "newest that fits both" }] },
      { say: "Now the failed fetch. It was tried twice, ten seconds each.", open: "http->tls" },
      { say: "The second try has come back, so the time spent is twenty seconds.", figures: { "try2.value": "10 s", spent: "20 s" }, pulse: ["try2"] },
      { say: "Twenty seconds is inside the limit of thirty.", evaluate: { waited: true }, focus: ["waited", "spent"] },
      { say: "So the installer gives up on this package alone, and does not abort.", decide: { verdict: "unresolved" }, focus: ["verdict", "limit"] },
      { say: "Before this change, the installer waited and retried. Inside tls-lib, the wait adds up like this.", open: "tls" },
      { say: "Three tries of thirty seconds each, ninety seconds in all.", put: { tries: 3, "per-try": 30 }, show: ["wait-result"], pulse: ["wait-result"] },
      { say: "But the registry was down, so no retry could have worked: the number of tries was a wrong assumption.", strike: { tries: true } },
      { say: "Back in the walk.", open: null },
      { part: "After", say: "The walk again, with the fix in place.", restart: true, enqueue: ["app"], mark: { "http->tls": "changed" } },
      { say: "Before this change, the first failed fetch stopped the whole install, and no lockfile was written.", show: ["ghost-abort"], focus: ["app", "ghost-abort"] },
      { say: "Now the lockfile is written for every resolved package, and only tls-lib is reported as unresolved.", hide: ["ghost-abort"], visit: null },
    ],
  },
  captions: ["The walk starts", "Router and http-client", "A race for json-parse", "The fetch fails", "Tls-lib is unresolved", "Inside json-parse", "The version is picked", "Inside the failed fetch", "Two tries", "Within the limit", "Give up on one package", "Inside tls-lib", "The old wait", "A wrong assumption", "Back in the walk", "The walk again", "What would have happened", "The lockfile is written"],
};

export const FIELD_VISUALS: FieldVisual[] = [flow, sequence, pipeline, table, anatomy, branchMap, chart, checklist, formula, graphWalk, range, ruler, states, thresholdRails, timeline, tree];

const blank = { action: "", find: "", role: "", query: "", value: "" } as const;

function say(text: string): Beat {
  return { kind: "say", text, ...blank };
}

export function fieldPoint(field: FieldVisual, stepMs: number[]): Point {
  const beats: Beat[] = [say(`Here is how the ${field.name} picture tells it.`)];
  field.visual.steps.forEach((_, step) => {
    beats.push({ kind: "show", text: field.captions[step] ?? `Step ${step + 1}`, ...blank, step });
    beats.push(say(`That was step ${step + 1} of the ${field.name} picture, and this sentence gives it time.`));
  });
  return { title: `Every step field of ${field.name}`, relatesTo: [], beats, visual: { kind: "none", source: "", caption: "" }, template: field.visual.template, scene: { visual: field.visual, stepMs } };
}

export function fieldPresentation(field: FieldVisual, stepMs: number[]): Presentation {
  return {
    points: [
      fieldPoint(field, stepMs),
      { title: "After the picture", relatesTo: [], beats: [say("And that is the end of this picture.")], visual: { kind: "none", source: "", caption: "" }, template: "" },
    ],
  };
}

export function stepFields(visual: SceneVisual): string[] {
  return [...new Set(visual.steps.flatMap((step) => Object.keys(step)))].sort();
}

export function fieldRecap(field: FieldVisual, stepMs: number[], id: string, cwd: string): Recap {
  const presentation = fieldPresentation(field, stepMs);
  const now = new Date().toISOString();
  return {
    id,
    createdAt: now,
    session: { agent: "claude-code", sessionId: `fields-${field.name}`, cwd },
    options: { model: null, language: "English", reset: false },
    stages: [{ name: "visuals", status: "done", note: `Every step field of ${field.name}`, error: null, startedAt: now, finishedAt: now }],
    requests: [],
    brief: null,
    copyId: null,
    presentation,
    product: null,
    snapshots: [],
    failures: [],
    timeline: buildTimeline(presentation, [], []),
    narration: null,
  };
}

export interface StepState {
  open: string | null;
  camera: string[] | "all";
  hidden: string[];
  shown: string[];
  marks: Record<string, string>;
  cleared: string[];
  title: string | null;
  callouts: string[];
  badges: Record<string, string>;
  pulse: string[];
  inner: string[];
  outer: string[];
}

type Raw = Record<string, unknown>;

function records(value: unknown): Raw[] {
  return Array.isArray(value) ? value.filter((item): item is Raw => typeof item === "object" && item !== null) : [];
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

function objects(data: Raw): Raw[] {
  const nodes = records(data.nodes);
  return [...nodes, ...records(data.edges), ...records(data.participants), ...records(data.messages), ...records(data.stages), ...records(data.tables)];
}

function idOf(item: Raw): string {
  return typeof item.id === "string" ? item.id : `${String(item.from)}->${String(item.to)}`;
}

export function expectedStates(visual: SceneVisual): StepState[] {
  const data = visual.data as Raw;
  const insides = new Map<string, string[]>();
  for (const node of records(data.nodes)) {
    const inside = node.inside as Raw | undefined;
    if (inside) insides.set(String(node.id), records(inside.nodes).map((inner) => String(inner.id)));
  }
  const top = records(data.nodes).map((node) => String(node.id));
  const hidden = new Set(objects(data).filter((item) => item.hidden === true).map(idOf));
  const marks: Record<string, string> = {};
  for (const item of objects(data)) if (typeof item.change === "string") marks[idOf(item)] = item.change;
  let open: string | null = null;
  let camera: string[] | "all" = "all";
  const badges = new Map<string, string>();
  return visual.steps.map((step) => {
    const before = open;
    if ("open" in step) open = (step.open as string | null) ?? null;
    if (step.camera !== undefined) camera = step.camera as string[] | "all";
    else if (open !== before) camera = "all";
    const shown = strings(step.show);
    for (const id of shown) hidden.delete(id);
    for (const id of strings(step.hide)) hidden.add(id);
    for (const [id, patch] of Object.entries((step.set ?? {}) as Record<string, Raw>)) {
      if (!("badge" in patch)) continue;
      if (typeof patch.badge === "string") badges.set(id, patch.badge);
      else badges.delete(id);
    }
    const cleared: string[] = [];
    for (const [id, mark] of Object.entries((step.mark ?? {}) as Record<string, string>)) {
      if (mark === "none") {
        delete marks[id];
        cleared.push(id);
      } else marks[id] = mark;
    }
    const inner = open ? (insides.get(open) ?? []) : [];
    return {
      open,
      camera,
      hidden: [...hidden],
      shown,
      marks: { ...marks },
      cleared,
      title: typeof step.title === "string" ? step.title : null,
      callouts: records(step.callout).map((callout) => String(callout.text)),
      badges: Object.fromEntries(badges),
      pulse: strings(step.pulse),
      inner,
      outer: open ? top.filter((id) => id !== open) : [],
    };
  });
}
