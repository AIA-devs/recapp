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

export const FIELD_VISUALS: FieldVisual[] = [flow, sequence, pipeline, table];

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
