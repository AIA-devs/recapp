import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import type { StreamTarget } from "../ask/events.js";
import { AskService } from "../ask/service.js";
import { sampleRecap } from "../ask/testing.js";
import type { Moment } from "../ask/types.js";

const at: Moment = { time: 7300, pointIndex: 1, beatIndex: 1, snapshotId: 1, url: "http://localhost:4870/" };
const roots: string[] = [];
after(async () => {
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })));
});

class Target implements StreamTarget {
  readonly written: string[] = [];
  readonly writableLength = 0;
  writeHead(): void {}
  write(chunk: string): boolean {
    this.written.push(chunk);
    return true;
  }
  end(): void {}
  destroy(): void {}
  on(): void {}
}

test("a stream that opens while the change list is still loading loses no question event", async () => {
  const root = await mkdtemp(join(tmpdir(), "recapp-stream-"));
  roots.push(root);
  const recap = sampleRecap("abcd1234", root);
  const service = new AskService({
    recaps: { get: () => recap, dirFor: (id) => join(root, id), save: async () => {} },
    adapterFor: () => null,
    toolServer: { command: "node", args: [] },
    toolEndpoint: () => "http://127.0.0.1:1/",
  });
  let loaded: () => void = () => {};
  const loading = new Promise<void>((resolve) => (loaded = resolve));
  service.extend({
    ready: () => loading,
    initialEvents: () => [{ event: "change", data: { id: "change-1" } }],
    recordChange: async () => ({ text: "", isError: true }),
    editChange: async () => ({ text: "", isError: true }),
    removeChange: async () => ({ text: "", isError: true }),
    currentChanges: async () => [],
  });
  await service.book("abcd1234");
  const target = new Target();
  const opening = service.open("abcd1234", target as never);
  await new Promise((resolve) => setTimeout(resolve, 20));
  const asked = await service.ask("abcd1234", "Asked while the list was loading", at);
  loaded();
  assert.equal(await opening, true);
  const events = target.written.filter((chunk) => chunk.startsWith("event:"));
  assert.ok(events[0]?.startsWith("event: question") && events[0].includes(asked.id), "the question asked during the gap is in the snapshot the client gets first");
  assert.ok(events[events.length - 1]?.startsWith("event: change"));
  await service.idle("abcd1234");
  service.stopAll();
});
