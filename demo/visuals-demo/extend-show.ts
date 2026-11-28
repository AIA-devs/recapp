import { readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

type Json = Record<string, unknown>;

interface Beat {
  kind: "say" | "do" | "show";
  text: string;
  action: string;
  find: string;
  role: string;
  query: string;
  value: string;
  step?: number;
}

interface Point {
  title: string;
  beats: Beat[];
  template?: string;
  scene?: { visual: { template: string; data: Json; steps: Json[] }; stepMs: number[] } | null;
}

interface Recap {
  id: string;
  presentation: { points: Point[] };
  snapshots: { pointIndex: number; beatIndex: number }[];
  failures: { pointIndex: number; beatIndex: number }[];
  extendedBy?: string;
}

interface LibraryModule {
  validateVisual(visual: unknown): { ok: boolean; issues?: { path: string; message: string }[]; warnings?: { path: string; message: string }[] };
  listSteps(scene: unknown): { minMs: number }[];
}

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const HOME = process.env.RECAPP_HOME ?? "/home/ivan_zhukau_work/.recapp-visuals-demo";
const id = process.argv[2];
if (!id || !/^[a-f0-9]{8}$/.test(id)) {
  console.error("Usage: node --experimental-strip-types demo/visuals-demo/extend-show.ts <recap id>");
  process.exit(1);
}
const MARK = "demo/visuals-demo/extend-show.ts";

const say = (text: string): Beat => ({ kind: "say", text, action: "", find: "", role: "", query: "", value: "" });
const show = (step: number, text: string): Beat => ({ kind: "show", text, action: "", find: "", role: "", query: "", value: "", step });

const dropOffFlow: { data: Json; steps: Json[] } = {
  data: {
    version: 1,
    id: "drop-off-flow",
    title: "Where one drop-off travels",
    summary: "The form posts to the server, which picks the cell, keeps only a hash of the code, saves the parcel and queues the text. A sender in the same process delivers it through the gateway.",
    direction: "right",
    groups: [{ id: "process", label: "One Node process: npm start", note: "The server and the sender run in the same process, started by npm start." }],
    nodes: [
      { id: "browser", kind: "client", label: "Send a parcel form", sublabel: "public/app.js", change: "changed", note: "The form in the Send a parcel card: the recipient's phone, the locker and the size.", ref: [{ file: "public/app.js" }] },
      {
        id: "server",
        kind: "service",
        label: "server.js",
        sublabel: "POST /api/parcels",
        group: "process",
        change: "changed",
        note: "Handles drop-offs one at a time, so two visitors never get the same cell.",
        ref: [{ file: "server.js", symbol: "dropOffNow" }],
        inside: {
          direction: "right",
          nodes: [
            { id: "dropoff", kind: "function", label: "dropOffNow", note: "Checks the phone, the locker and the size, then does the rest of the drop-off.", ref: [{ file: "server.js", symbol: "dropOffNow" }] },
            { id: "pickcell", kind: "function", label: "smallest free cell", sublabel: "S fits S, M, L", note: "Free cells of the locker that the size fits, sorted by size; the first one wins.", ref: [{ file: "server.js", symbol: "dropOffNow" }] },
            { id: "protect", kind: "function", label: "protectCode", sublabel: "codes.js", note: "Makes a random 16-byte salt and an scrypt hash of the six-digit code. Only these two are stored.", ref: [{ file: "codes.js", symbol: "protectCode" }] },
            { id: "queue", kind: "function", label: "queueSms", sublabel: "outbox.js", note: "Appends the text to data/outbox.json as pending, with no tries yet.", ref: [{ file: "outbox.js", symbol: "queueSms" }] },
          ],
          edges: [
            { from: "dropoff", to: "pickcell", label: "locker, size" },
            { from: "dropoff", to: "protect", label: "the code" },
            { from: "dropoff", to: "queue", label: "text with the code", style: "async" },
          ],
        },
      },
      { id: "parcels", kind: "file", label: "data/parcels.json", note: "The parcels. A new one keeps codeSalt and codeHash, never the code.", ref: [{ file: "store.js", symbol: "saveParcels" }] },
      { id: "outbox", kind: "file", label: "data/outbox.json", hidden: true, change: "added", note: "Texts waiting to be sent, kept on disk so a restart loses nothing.", ref: [{ file: "store.js", symbol: "saveOutbox" }] },
      { id: "sender", kind: "worker", label: "Sender", sublabel: "outbox.js, every 0.5 s", group: "process", hidden: true, change: "added", note: "Every half second takes the next text that is due and tries the gateway. Busy: waits 2, 4, 8, 16 s, five tries in all. Unreachable: gives up at once.", ref: [{ file: "outbox.js", symbol: "deliverOne" }] },
      { id: "gateway", kind: "external", label: "SMS gateway", sublabel: "sms.js, unchanged", note: "The stand-in for the real gateway: one message every 2 seconds, numbers ending in 00 cannot be reached.", ref: [{ file: "sms.js", symbol: "sendSms" }] },
      { id: "phone", kind: "user", label: "Recipient's phone", sublabel: "data/sms.json", note: "In this test setup delivered texts land in data/sms.json, which the page shows on the right." },
    ],
    edges: [
      { from: "browser", to: "server", label: "POST /api/parcels" },
      { from: "server", to: "parcels", label: "saveParcels", style: "data" },
      { from: "server", to: "outbox", label: "queueSms", style: "async", hidden: true },
      { from: "sender", to: "outbox", label: "next due text", style: "data", hidden: true },
      { from: "sender", to: "gateway", label: "sendSms", hidden: true },
      { from: "gateway", to: "phone", label: "text", style: "async" },
    ],
  },
  steps: [
    {
      part: "One drop-off",
      title: "Beside the page, the form posts the phone, locker and size to my server.",
      send: [{ path: ["browser", "server"], label: "phone, A, size S", tone: "request" }],
      set: { server: { status: "busy" } },
      callout: [{ at: "server", text: "One drop-off at a time" }],
    },
    { title: "I open the server node to look inside the drop-off handler.", open: "server" },
    {
      title: "Cell, code, text",
      send: [
        { path: ["dropoff", "pickcell"], label: "locker A, size S", tone: "request" },
        { path: ["pickcell", "dropoff"], label: "cell A2", tone: "response" },
        { path: ["dropoff", "protect"], label: "six digits", tone: "data" },
        { path: ["dropoff", "queue"], label: "text", tone: "event", with: "previous" },
      ],
      set: { pickcell: { badge: "A2" }, protect: { badge: "salt + hash" } },
    },
    {
      title: "The parcel is saved, its text goes to the new outbox, the page gets A2.",
      open: null,
      show: ["outbox", "server->outbox"],
      send: [
        { path: ["server", "parcels"], label: "P-1006, hash only", tone: "data" },
        { path: ["server", "outbox"], label: "text", tone: "event", with: "previous" },
        { path: ["server", "browser"], label: "201 · cell A2", tone: "response" },
      ],
      set: { parcels: { badge: "+1 parcel" }, outbox: { badge: "1 pending" }, server: { status: "ok" } },
    },
    {
      part: "In the background",
      title: "In the background the sender takes the due text from the outbox and sends it through the gateway, which delivers the code to the recipient's phone.",
      show: ["sender", "sender->outbox", "sender->gateway"],
      send: [
        { path: ["outbox", "sender"], label: "due text", tone: "data" },
        { path: ["sender", "gateway", "phone"], label: "code text", tone: "request" },
      ],
      set: { outbox: { badge: null }, phone: { badge: "1 text" }, server: { status: null }, gateway: { status: "ok" } },
      pulse: ["phone"],
    },
    {
      title: "If the gateway is busy, as in a burst, it answers busy, so the sender counts one try and waits two seconds.",
      camera: ["sender", "gateway"],
      send: [
        { path: ["sender", "gateway"], label: "next text", tone: "request" },
        { path: ["gateway", "sender"], label: "GatewayBusy", tone: "error" },
      ],
      set: { gateway: { status: "busy" }, sender: { badge: "try 1 of 5" }, "sender->gateway": { status: "error" } },
      callout: [{ at: "sender", text: "Waits 2 s, then 4, 8, 16" }],
    },
    {
      title: "The text to the number ending in 00 goes to the gateway and comes back unreachable, so the outbox marks it failed.",
      camera: "all",
      send: [
        { path: ["sender", "gateway"], label: "to …0300", tone: "request" },
        { path: ["gateway", "sender"], label: "Unreachable", tone: "error" },
      ],
      set: { gateway: { status: "error" }, sender: { badge: null }, "sender->gateway": { status: null }, outbox: { badge: "1 failed" } },
      pulse: ["outbox"],
      callout: [{ at: "outbox", text: "Kept as failed, with the reason" }],
    },
    {
      title: "The second large parcel reaches the server and is refused: no room for L.",
      focus: ["browser", "server", "browser->server"],
      send: [
        { path: ["browser", "server"], label: "size L", tone: "request" },
        { path: ["server", "browser"], label: "409 no room", tone: "error" },
      ],
      set: { server: { status: "error" }, gateway: { status: null } },
      callout: [{ at: "server", text: "Central Station has no room for L" }],
    },
    {
      part: "What changed",
      title: "Now the marks show what I added and what I changed in this flow.",
      camera: "all",
      set: { server: { status: null, label: "server.js: drop-off", sublabel: "POST /api/parcels added" }, outbox: { badge: null } },
      mark: { outbox: "added", sender: "added", "server->outbox": "added", "sender->gateway": "added", parcels: "changed", browser: "changed" },
    },
  ],
};

const trackingPipeline: { data: Json; steps: Json[] } = {
  data: {
    version: 1,
    id: "parcel-tracking",
    title: "The way of a parcel, as the Track card shows it",
    summary: "GET /api/parcels/:id builds three stages from the parcel and its code text in the outbox, and rings the last one reached. No phone, code or cell is shown.",
    item: "One parcel",
    lanes: [
      { id: "locker", label: "At the locker", note: "What the visitor does at the locker or on the page." },
      { id: "texts", label: "Outbox and gateway", note: "The code text, delivered by the sender in outbox.js." },
      { id: "recipient", label: "Recipient", note: "The person the parcel is for." },
    ],
    stages: [
      { id: "dropped", label: "Dropped off", sublabel: "droppedAt", lane: "locker", change: "added", note: "Reached when the parcel is saved; its time is droppedAt.", ref: [{ file: "server.js", symbol: "trackParcel" }] },
      { id: "texted", label: "Code texted", sublabel: "outbox: sent", lane: "texts", change: "added", note: "Reached when the code text has status sent. Says how many tries it took when more than one, or that the number could not be reached.", ref: [{ file: "server.js", symbol: "trackParcel" }, { file: "outbox.js", symbol: "deliverOne" }] },
      { id: "picked", label: "Picked up", sublabel: "pickedUpAt", lane: "recipient", change: "added", note: "Reached when the parcel is picked up. For an expired parcel this stage says Expired, with expiredAt.", ref: [{ file: "server.js", symbol: "trackParcel" }] },
    ],
  },
  steps: [
    { part: "P-1006", title: "P-1006: waiting in its cell", at: "texted", callout: [{ at: "texted", text: "The current stage gets the ring" }] },
    { part: "P-1007", title: "Back to the start: P-1007", at: "dropped" },
    { title: "P-1007: texted on the first try", at: "texted", set: { texted: { badge: "1 try" } }, pulse: ["texted"] },
    {
      part: "P-1008",
      title: "P-1008 stops at Code texted, and Picked up is greyed out.",
      at: "texted",
      camera: ["dropped", "texted"],
      set: { texted: { status: "error", badge: "unreachable" }, picked: { status: "off" } },
      callout: [{ at: "texted", text: "The number could not be reached" }],
    },
    {
      part: "The last stage",
      title: "The ring moves to the last stage: Picked up, or Expired after seven days.",
      at: "end",
      camera: "all",
      set: { texted: { status: null, badge: null }, picked: { status: null, sublabel: "or Expired after 7 days" } },
      focus: ["picked"],
    },
  ],
};

const sequenceExtra: Json = {
  part: "A catch",
  title: "In a burst the sender trips the limit",
  at: "busy",
  set: { try1: { status: "error" }, sender: { badge: null } },
  pulse: ["try1"],
  callout: [{ at: "try1", text: "No pacing: in a burst its own tries hit the 2 s limit" }],
};

const outboxTable: Json = {
  id: "outbox",
  label: "outbox.json",
  hidden: true,
  change: "added",
  note: "Texts waiting to be sent. A sent record stays for tracking, without its text.",
  ref: [{ file: "outbox.js", symbol: "queueSms" }],
  columns: [
    { id: "parcel", label: "parcelId" },
    { id: "kind", label: "kind" },
    { id: "status", label: "status" },
    { id: "tries", label: "tries", align: "right" },
    { id: "text", label: "text" },
  ],
  rows: [],
};

const tableExtra: Json[] = [
  {
    part: "After the upgrade",
    title: "Each file gets a new row: P-1006 with its hash, and its pending text.",
    show: ["outbox"],
    apply: [
      { table: "parcels", insert: { id: "r7", cells: { id: "P-1006", cell: "A2", status: "waiting", dropped: "just now", picked: null, salt: "5c1e…", hash: "9b04…" } } },
      { table: "outbox", insert: { id: "o1", cells: { parcel: "P-1006", kind: "code", status: "pending", tries: 0, text: "…Pickup code: ……" } } },
    ],
    focus: ["parcels#r7", "outbox#o1"],
  },
  {
    title: "Sent: the text with the code goes",
    camera: ["outbox"],
    apply: [{ table: "outbox", update: "o1", cells: { status: "sent", tries: 1, text: null } }],
    mark: { "outbox.text": "changed" },
    focus: ["outbox#o1"],
    callout: [{ at: "outbox#o1", text: "Kept for the Track card" }],
  },
  { title: "The outbox goes away, and this is the parcels file as it ends up.", camera: "all", hide: ["outbox"], mark: { "outbox.text": "none" }, focus: ["parcels"] },
];

function beatsAfter(beats: Beat[], index: number, added: Beat[]): Beat[] {
  return [...beats.slice(0, index + 1), ...added, ...beats.slice(index + 1)];
}

function check(point: Point, label: string): void {
  const texts = new Set(point.beats.map((beat) => beat.text));
  if (texts.size === 0) throw new Error(`${label}: no beats`);
}

function expectText(point: Point, index: number, start: string): void {
  const beat = point.beats[index];
  if (!beat || !beat.text.startsWith(start)) throw new Error(`The show is not the one this script was written for: point "${point.title}", beat ${index} is "${beat?.text ?? ""}", expected it to start with "${start}"`);
}

const file = join(HOME, "recaps", id, "recap.json");
const recap = JSON.parse(await readFile(file, "utf8")) as Recap;
if (recap.extendedBy === MARK) {
  console.log(`Recap ${id} was already extended by this script.`);
  process.exit(0);
}
const library = (await import(pathToFileURL(join(ROOT, "visuals", "dist", "visuals.js")).href)) as LibraryModule;
const points = recap.presentation.points;
const [p1, , p3, p4, , p6] = [points[0], points[1], points[2], points[3], points[4], points[5]];
const send = points[1] as Point;
const outbox = p3 as Point;
const tracking = p4 as Point;
const upgrade = p6 as Point;
if (!p1) throw new Error("The show has no points");

expectText(send, 4, "I send the parcel");
expectText(send, 6, "I send it too");
expectText(send, 11, "I send the large parcel");
expectText(send, 14, "The large one took A5");
expectText(outbox, 11, "There are two catches");
expectText(tracking, 3, "Dropped off and Code texted");
expectText(tracking, 6, "This one went out right behind the first");
expectText(tracking, 9, "For the unreachable number");
expectText(upgrade, 9, "Four upgraded, two deleted");
if (outbox.scene?.visual.template !== "sequence" || upgrade.scene?.visual.template !== "table") throw new Error("Points 3 and 6 do not hold the copy's sequence and table");

const originals = points.map((point) => [...point.beats]);

let b = send.beats;
b = beatsAfter(b, 4, [
  show(0, "Beside the page, the form posts the phone, locker and size to my server."),
  say("It's the same click as on the page, and the server handles one drop-off at a time."),
  show(1, "I open the server node to look inside the drop-off handler."),
  say("Inside the server the handler does three things."),
  show(2, "The handler asks for a cell for size S and gets A2 back, then sends the six digits to be hashed and the text to the queue."),
  say("A2 is the smallest free cell that fits, and from here on only the salted hash of the code is kept."),
  show(3, "The parcel is saved, its text goes to the new outbox, the page gets A2."),
  say("It answers at once, without waiting for the text to go out."),
]);
const afterSecond = b.indexOf(send.beats[6] as Beat);
b = beatsAfter(b, afterSecond, [
  show(4, "In the background the sender takes the due text from the outbox and sends it through the gateway, which delivers the code to the recipient's phone."),
  say("The sender runs in the same process and checks the outbox every half second; the text shows up on the phone on the right."),
  show(5, "If the gateway is busy, as in a burst, it answers busy, so the sender counts one try and waits two seconds."),
  say("In this run every code went through on the first try; after each busy answer it would wait longer: four, eight, then sixteen seconds."),
]);
const afterLarge = b.indexOf(send.beats[11] as Beat);
b = beatsAfter(b, afterLarge, [show(6, "The text to the number ending in 00 goes to the gateway and comes back unreachable, so the outbox marks it failed."), say("The sender gives up on it at once instead of retrying, and the text stays in the outbox with the reason.")]);
const beforeRoom = b.indexOf(send.beats[14] as Beat);
b = [...b.slice(0, beforeRoom), show(7, "The second large parcel reaches the server and is refused: no room for L."), ...b.slice(beforeRoom)];
b = [...b, show(8, "Now the marks show what I added and what I changed in this flow."), say("So the outbox file and the sender are new, the server and the parcels file changed, and the gateway stand-in stayed as it was.")];
send.beats = b;
send.template = "flow";
send.scene = { visual: { template: "flow", data: dropOffFlow.data, steps: dropOffFlow.steps }, stepMs: [] };

let t = tracking.beats;
t = [...t.slice(0, 3), show(0, "Beside it, P-1006 has gone through Dropped off to Code texted, which gets the ring."), ...t.slice(3)];
const afterSecondTrack = t.indexOf(tracking.beats[5] as Beat);
t = [...t.slice(0, afterSecondTrack + 1), show(1, "The second parcel, P-1007, starts again at Dropped off."), say("Its lanes show who does each stage: the locker, the outbox and gateway, and the recipient."), show(2, "It moves on to Code texted, sent on the first try."), ...t.slice(afterSecondTrack + 1)];
const beforeUnreachable = t.indexOf(tracking.beats[9] as Beat);
t = [...t.slice(0, beforeUnreachable), show(3, "P-1008 stops at Code texted, and Picked up is greyed out."), ...t.slice(beforeUnreachable)];
t = [...t, show(4, "The ring moves to the last stage: Picked up, or Expired after seven days."), say("We'll see both with the seed parcels.")];
tracking.beats = t;
tracking.template = "pipeline";
tracking.scene = { visual: { template: "pipeline", data: trackingPipeline.data, steps: trackingPipeline.steps }, stepMs: [] };

const sequenceSteps = outbox.scene.visual.steps.length;
outbox.scene.visual.steps.push(sequenceExtra);
outbox.beats = [...outbox.beats.slice(0, 11), show(sequenceSteps, "In a burst, the sender's own first try runs into the gateway's two-second limit."), ...outbox.beats.slice(11)];

const tableSteps = upgrade.scene.visual.steps.length;
(upgrade.scene.visual.data.tables as Json[]).push(outboxTable);
upgrade.scene.visual.steps.push(...tableExtra);
const afterCounts = upgrade.beats.indexOf(upgrade.beats[9] as Beat);
upgrade.beats = beatsAfter(upgrade.beats, afterCounts, [
  show(tableSteps, "Each file gets a new row: P-1006 with its hash, and its pending text."),
  say("A parcel dropped off after the upgrade is hashed from the start; its waiting text is the one place the code still exists."),
  show(tableSteps + 1, "The gateway takes the text: status sent, one try, and the text cell is emptied."),
  say("The record stays for tracking, without the code."),
  show(tableSteps + 2, "The outbox goes away, and this is the parcels file as it ends up."),
]);

for (const [index, point] of points.entries()) {
  check(point, `Point ${index + 1}`);
  if (!point.scene) continue;
  const visual = point.scene.visual;
  const result = library.validateVisual(visual);
  for (const issue of result.issues ?? []) console.error(`Point ${index + 1}: ${issue.path}: ${issue.message}`);
  for (const warning of result.warnings ?? []) console.log(`Point ${index + 1} warning: ${warning.path}: ${warning.message}`);
  if (!result.ok) throw new Error(`The visual of point ${index + 1} does not pass validateVisual`);
  point.scene.stepMs = library.listSteps({ version: 1, ...visual.data, template: visual.template, steps: visual.steps }).map((step) => Math.max(0, Math.ceil(step.minMs)));
  const shown = point.beats.filter((beat) => beat.kind === "show").map((beat) => beat.step);
  const expected = visual.steps.map((_, step) => step);
  if (JSON.stringify(shown) !== JSON.stringify(expected)) throw new Error(`Point ${index + 1} shows steps ${shown.join(",")}, expected ${expected.join(",")}`);
  console.log(`Point ${index + 1}: ${visual.template}, ${visual.steps.length} steps, ${point.scene.stepMs.join(" ")} ms`);
}

const remap = (entry: { pointIndex: number; beatIndex: number }) => {
  const beat = originals[entry.pointIndex]?.[entry.beatIndex];
  const now = beat ? (points[entry.pointIndex]?.beats.indexOf(beat) ?? -1) : -1;
  if (now < 0) throw new Error(`Lost beat ${entry.beatIndex} of point ${entry.pointIndex + 1}`);
  entry.beatIndex = now;
};
recap.snapshots.forEach(remap);
recap.failures.forEach(remap);
recap.extendedBy = MARK;

await writeFile(`${file}.tmp`, JSON.stringify(recap, null, 2) + "\n");
await rename(`${file}.tmp`, file);
console.log(`Recap ${id} extended. Run recapp narrate ${id} to speak the new lines and rebuild the timeline.`);
