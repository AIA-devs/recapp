import assert from "node:assert/strict";
import { test } from "node:test";
import { SerialQueues } from "./queue.js";

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => {};
  const promise = new Promise<void>((done) => (resolve = done));
  return { promise, resolve };
}

test("runs the jobs of one key one at a time, in order", async () => {
  const queues = new SerialQueues();
  const log: string[] = [];
  let running = 0;
  let most = 0;
  const gates = [deferred(), deferred(), deferred()];
  const done = gates.map((gate, index) =>
    queues.push("recap", async () => {
      running++;
      most = Math.max(most, running);
      log.push(`start ${index}`);
      await gate.promise;
      log.push(`end ${index}`);
      running--;
    }),
  );
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(log, ["start 0"]);
  assert.equal(queues.size("recap"), 3);
  gates[2]?.resolve();
  gates[1]?.resolve();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(log, ["start 0"]);
  gates[0]?.resolve();
  await Promise.all(done);
  assert.deepEqual(log, ["start 0", "end 0", "start 1", "end 1", "start 2", "end 2"]);
  assert.equal(most, 1);
  assert.equal(queues.size("recap"), 0);
});

test("goes on with the next job when one fails", async () => {
  const errors: string[] = [];
  const queues = new SerialQueues((key, error) => errors.push(`${key}: ${(error as Error).message}`));
  const log: string[] = [];
  void queues.push("recap", async () => {
    throw new Error("broken");
  });
  await queues.push("recap", async () => {
    log.push("second");
  });
  assert.deepEqual(log, ["second"]);
  assert.deepEqual(errors, ["recap: broken"]);
});

test("runs different keys side by side", async () => {
  const queues = new SerialQueues();
  const gate = deferred();
  const log: string[] = [];
  const first = queues.push("one", async () => {
    log.push("one");
    await gate.promise;
  });
  await queues.push("two", async () => {
    log.push("two");
  });
  assert.deepEqual(log, ["one", "two"]);
  gate.resolve();
  await first;
  await queues.idle("one");
  assert.equal(queues.size("one"), 0);
});
