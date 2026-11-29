import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { buildTimeline, type Beat, type Presentation } from "../presentation.js";
import type { Recap } from "../recap.js";
import type { RecapStore } from "../store.js";
import { fakeVoice } from "../voice/fake.js";
import type { VoiceProvider } from "../voice/types.js";
import { narrationRoutes, renarrate } from "./narration-route.js";

const homes: string[] = [];
const servers: Server[] = [];

after(async () => {
  for (const server of servers) server.close();
  await Promise.all(homes.map((home) => rm(home, { recursive: true, force: true })));
});

async function home(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "recapp-renarrate-"));
  homes.push(dir);
  return dir;
}

const say = (text: string): Beat => ({ kind: "say", text, action: "", find: "", role: "", query: "", value: "" });
const none = { kind: "none", source: "", caption: "" } as const;
const presentation: Presentation = {
  points: [
    { title: "One", relatesTo: [1], beats: [say("First thing.")], visual: none },
    { title: "Two", relatesTo: [1], beats: [say("Second thing.")], visual: none },
  ],
};

function oldRecap(): Recap {
  const stored = buildTimeline(presentation, [], []);
  const contiguous = { ...stored, points: [{ start: 0, end: 1500 }, { start: 1500, end: 3000 }], segments: stored.segments.map((segment, index) => ({ ...segment, start: index * 1500, end: (index + 1) * 1500 })), duration: 3000 };
  return {
    id: "0123abcd",
    createdAt: "2026-11-27T20:00:00.000Z",
    session: { agent: "claude-code", sessionId: "session-1234", cwd: tmpdir() },
    options: { model: null, language: null, reset: false },
    stages: ["brief", "script", "visuals", "app", "snapshots"].map((name) => ({ name, status: "done", note: null, error: null, startedAt: null, finishedAt: null })),
    requests: [{ index: 1, text: "Build it", timestamp: null }],
    brief: null,
    copyId: "copy-1",
    presentation: structuredClone(presentation),
    product: null,
    snapshots: [],
    failures: [],
    timeline: contiguous,
  };
}

function counting(): VoiceProvider & { calls: number } {
  const voice = fakeVoice({});
  const counted = { ...voice, calls: 0, speak: async (text: string) => ((counted.calls += 1), voice.speak(text)) };
  return counted;
}

test("narrating a recap prepared earlier adds the narration and its timeline and touches nothing else", async () => {
  const dir = await home();
  const recap = oldRecap();
  const before = structuredClone(recap);
  const saved: Recap[] = [];
  const voice = counting();
  const done = await renarrate(recap, async (copy) => void saved.push(structuredClone(copy)), { provider: voice, home: dir });
  assert.equal(done.clips, 2);
  assert.match(done.note, /^2 recordings, 0 from the cache/);
  assert.equal(saved.length, 1);
  const { narration, timeline, stages, guide, bridge, ...rest } = recap;
  const { narration: _gone, timeline: _old, stages: oldStages, guide: _guide, bridge: _bridge, ...restBefore } = before;
  assert.equal(voice.calls, 2 + (guide?.lines.length ?? 0) + (bridge?.lines.length ?? 0));
  assert.equal(guide?.lines.length ?? 0, 0, "a show without visuals records no line of its own, and nothing to fill the wait for an answer");
  assert.deepEqual(rest, restBefore);
  assert.deepEqual(stages.slice(0, 5), oldStages);
  assert.equal(stages[5]?.name, "narration");
  assert.equal(stages[5]?.status, "done");
  assert.equal(narration?.clips.length, 2);
  assert.ok(timeline && timeline.segments.every((segment) => segment.clip));
  assert.equal(timeline?.duration, (timeline?.segments[1]?.end ?? 0));

  const calls = voice.calls;
  const again = await renarrate(recap, async () => {}, { provider: voice, home: dir });
  assert.equal(voice.calls, calls, "a narration redone with the same text comes from the cache");
  assert.match(again.note, /2 from the cache/);
  assert.equal(recap.stages.filter((stage) => stage.name === "narration").length, 1);
});

function serve(handler: ReturnType<typeof narrationRoutes>): Promise<string> {
  const server = createServer((req, res) => {
    void handler(req, res).then((handled) => {
      if (!handled) {
        res.writeHead(404);
        res.end();
      }
    });
  });
  servers.push(server);
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve(`http://127.0.0.1:${(server.address() as { port: number }).port}`)));
}

test("the route narrates a recap one run at a time, and not while it is prepared", async () => {
  const dir = await home();
  const recap = oldRecap();
  const store = { get: (id: string) => (id === recap.id ? recap : null), save: async () => {} } as unknown as RecapStore;
  let preparing = false;
  const base = await serve(
    narrationRoutes({
      store,
      preparing: () => preparing,
      provider: async () => {
        await new Promise((done) => setTimeout(done, 200));
        return counting();
      },
      home: dir,
    }),
  );
  const post = (id: string) => fetch(`${base}/api/recaps/${id}/narration`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  assert.equal((await fetch(`${base}/api/recaps/${recap.id}/narration`, { method: "POST", body: "x" })).status, 415);
  assert.equal((await post("ffffffff")).status, 404);
  preparing = true;
  assert.equal((await post(recap.id)).status, 409);
  preparing = false;
  const [response, second] = await Promise.all([post(recap.id), post(recap.id)]);
  assert.deepEqual([response.status, second.status].sort(), [200, 409], "a second run while one runs is refused");
  const body = (await response.json()) as { clips: number; duration: number };
  assert.equal(body.clips, 2);
  assert.equal(body.duration, recap.timeline?.duration);
  assert.equal((await fetch(`${base}/api/recaps/${recap.id}/narration`)).status, 404, "only POST narrates");
});
