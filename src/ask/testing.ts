import { buildTimeline, type Beat, type Presentation, type Snapshot } from "../presentation.js";
import type { Brief, Recap } from "../recap.js";
import type { LivePage, LiveStatus } from "./live.js";

const say = (text: string): Beat => ({ kind: "say", text, action: "", find: "", role: "", query: "", value: "" });
const click = (text: string, query: string): Beat => ({ kind: "do", text, action: "click", find: "role", role: "button", query, value: "" });
const open = (text: string, path: string): Beat => ({ kind: "do", text, action: "goto", find: "", role: "", query: "", value: path });

export function sampleRecap(id = "abcd1234", dir = "/tmp/recapp-sample"): Recap {
  const presentation: Presentation = {
    points: [
      {
        title: "Where things stand",
        relatesTo: [1],
        beats: [open("Open the idea board", "/"), say("Voting works, and every idea starts at zero.")],
        visual: { kind: "none", source: "", caption: "" },
      },
      {
        title: "Taking a vote back",
        relatesTo: [2],
        beats: [say("Clicking again takes the vote back."), click("Take the vote back", "Take back your vote for Dark mode"), say("The vote is returned.")],
        visual: { kind: "none", source: "", caption: "" },
      },
    ],
  };
  const snapshots: Snapshot[] = [
    { id: 0, pointIndex: 0, beatIndex: 0, file: "0000.png", url: "http://localhost:4870/", status: 200, box: null, before: null },
    { id: 1, pointIndex: 1, beatIndex: 1, file: "0001.png", url: "http://localhost:4870/", status: 200, box: null, before: null },
  ];
  const brief: Brief = {
    title: "Voting on the idea board",
    summary: "Each visitor has three votes, one per idea.",
    items: [{ request: "Add voting", sourceMessages: [1], status: "done", result: "Visitors vote.", evidence: "Checked with curl." }],
    decisions: [{ decision: "Visitors are told apart by a cookie", reason: "There is no sign-in" }],
    run: { kind: "web_app", install: "", start: "npm start", url: "http://localhost:4870", portEnv: "PORT", reset: "", notes: "" },
    demo: [],
    questions: [],
    risks: ["Nobody opened the page in a browser"],
  };
  return {
    id,
    createdAt: "2026-11-27T00:00:00.000Z",
    session: { agent: "claude-code", sessionId: "11111111-2222-3333-4444-555555555555", cwd: dir },
    options: { model: "sonnet", language: null, reset: false },
    stages: [],
    requests: [],
    brief,
    copyId: "copy-session",
    presentation,
    product: null,
    snapshots,
    failures: [],
    timeline: buildTimeline(presentation, snapshots, []),
  };
}

const shown = (text: string, step: number): Beat => ({ kind: "show", text, action: "", find: "", role: "", query: "", value: "", step });

export const VOTES_FLOW = {
  title: "Votes",
  nodes: [
    { id: "board", kind: "client", label: "Idea board" },
    {
      id: "api",
      kind: "service",
      label: "Votes API",
      group: "server",
      inside: { nodes: [{ id: "limit", kind: "function", label: "Rate limit" }, { id: "store", kind: "database", label: "votes.json" }], edges: [{ from: "limit", to: "store" }] },
    },
    { id: "mail", kind: "worker", label: "Mailer", group: "server" },
  ],
  edges: [
    { from: "board", to: "api", label: "vote" },
    { id: "notify", from: "api", to: "mail", label: "notify" },
  ],
  groups: [{ id: "server", label: "Server" }],
};

export function visualRecap(id = "abcd1234", dir = "/tmp/recapp-sample"): Recap {
  const recap = sampleRecap(id, dir);
  const points = recap.presentation?.points ?? [];
  const second = points[1];
  if (!recap.presentation || !second) throw new Error("The sample has no second point");
  second.beats = [say("Clicking again takes the vote back."), shown("The vote reaches the API", 0), click("Take the vote back", "Take back your vote for Dark mode"), shown("Inside the API", 1), say("The vote is returned."), shown("The whole picture again", 2)];
  second.scene = { visual: { template: "flow", data: structuredClone(VOTES_FLOW), steps: [{ focus: ["board", "api"] }, { open: "api" }, { open: null, focus: ["api"] }] }, stepMs: [800, 800, 800] };
  points.push({
    title: "Who is told",
    relatesTo: [],
    beats: [say("The mailer hears about every vote."), shown("The mailer", 0)],
    visual: { kind: "none", source: "", caption: "" },
    scene: { visual: { template: "flow", data: { title: "Telling people", nodes: [{ id: "mail", kind: "worker", label: "Mailer" }, { id: "inbox", kind: "external", label: "Inbox" }], edges: [{ from: "mail", to: "inbox" }] }, steps: [{ focus: ["inbox"] }] }, stepMs: [800] },
  });
  recap.snapshots = [
    { id: 0, pointIndex: 0, beatIndex: 0, file: "0000.png", url: "http://localhost:4870/", status: 200, box: null, before: null },
    { id: 1, pointIndex: 1, beatIndex: 2, file: "0001.png", url: "http://localhost:4870/", status: 200, box: null, before: null },
  ];
  recap.timeline = buildTimeline(recap.presentation, recap.snapshots, []);
  return recap;
}

export class FakeLivePage implements LivePage {
  readonly calls: string[] = [];
  readonly acted: Beat[] = [];
  current: LiveStatus = { state: "ready", snapshotId: 0, offScript: false, url: "http://localhost:4870/", warning: null, error: null };
  failAct: string | null = null;
  failScreenshot = false;
  aria = '- heading "Ideas" [level=1]\n- button "Vote for Dark mode"';
  note: string | null = null;

  status(): LiveStatus {
    this.calls.push("status");
    return { ...this.current };
  }

  async restore(snapshotId: number): Promise<void> {
    this.calls.push(`restore ${snapshotId}`);
    this.current = { ...this.current, snapshotId, offScript: false };
  }

  async act(beat: Beat): Promise<{ url: string; status: number | null }> {
    this.calls.push(`act ${beat.action}`);
    if (this.failAct) throw new Error(this.failAct);
    this.acted.push(beat);
    this.current = { ...this.current, offScript: true };
    return { url: this.current.url ?? "", status: beat.action === "goto" ? 200 : null };
  }

  async look(): Promise<{ url: string; title: string; aria: string; note?: string }> {
    this.calls.push("look");
    const page = { url: this.current.url ?? "", title: "Idea board", aria: this.aria };
    return this.note === null ? page : { ...page, note: this.note };
  }

  async screenshot(): Promise<Buffer> {
    this.calls.push("screenshot");
    if (this.failScreenshot) throw new Error("The page could not be pictured");
    return Buffer.from(`picture ${this.acted.length}`);
  }
}
