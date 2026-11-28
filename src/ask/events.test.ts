import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, test } from "node:test";
import { EventHub, SseReader, sseMessage, type SseFrame } from "./events.js";
import type { Question } from "./types.js";

const question: Question = {
  id: "0123456789ab",
  text: "Why?\nReally?",
  at: { time: 1000, pointIndex: 0, beatIndex: 0, snapshotId: null, url: null },
  askedAt: "2026-11-27T00:00:00.000Z",
  status: "waiting",
  answer: "",
  actions: [],
  error: null,
};

test("writes one event per message with its data on one line", () => {
  assert.equal(sseMessage({ event: "answer", data: { id: "a", delta: "line one\nline two" } }), 'event: answer\ndata: {"id":"a","delta":"line one\\nline two"}\n\n');
  assert.equal(sseMessage({ event: "player", data: { seek: 63500 } }), 'event: player\ndata: {"seek":63500}\n\n');
  const frame = sseMessage({ event: "question", data: question });
  assert.equal(frame.split("\n").length, 4);
  assert.match(frame, /^event: question\ndata: \{"id":"0123456789ab"/);
});

test("reads events back however the stream is cut", () => {
  const text =
    "retry: 2000\n\n: keep-alive\n\n" +
    sseMessage({ event: "question", data: question }) +
    sseMessage({ event: "answer", data: { id: question.id, delta: "Because" } }) +
    "event: note\r\ndata: first\r\ndata: second\r\n\r\n";
  for (const size of [1, 2, 7, text.length]) {
    const reader = new SseReader();
    const frames: SseFrame[] = [];
    for (let index = 0; index < text.length; index += size) frames.push(...reader.push(text.slice(index, index + size)));
    assert.deepEqual(
      frames.map((frame) => frame.event),
      ["question", "answer", "note"],
    );
    assert.deepEqual(JSON.parse(frames[0]?.data ?? "null"), question);
    assert.deepEqual(JSON.parse(frames[1]?.data ?? "null"), { id: question.id, delta: "Because" });
    assert.equal(frames[2]?.data, "first\nsecond");
  }
});

const servers: Server[] = [];
after(() => servers.forEach((server) => server.close()));

test("sends what is published to every open stream of the recap, and only to it", async () => {
  const hub = new EventHub();
  const server = createServer((req, res) => hub.open(req.url === "/other" ? "other" : "recap", res, [{ event: "question", data: question }]));
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;

  const open = async (path: string) => {
    const controller = new AbortController();
    const response = await fetch(`http://127.0.0.1:${port}${path}`, { signal: controller.signal });
    assert.equal(response.headers.get("content-type"), "text/event-stream; charset=utf-8");
    const reader = response.body!.pipeThrough(new TextDecoderStream()).getReader();
    const sse = new SseReader();
    const frames: SseFrame[] = [];
    const next = async (count: number) => {
      while (frames.length < count) {
        const { value, done } = await reader.read();
        if (done) break;
        frames.push(...sse.push(value));
      }
      return frames.slice(0, count);
    };
    return { next, close: () => controller.abort() };
  };

  const first = await open("/");
  const second = await open("/");
  const other = await open("/other");
  assert.equal((await first.next(1))[0]?.event, "question");
  await second.next(1);
  await other.next(1);
  while (hub.count("recap") < 2) await new Promise((resolve) => setTimeout(resolve, 5));

  hub.publish("recap", { event: "answer", data: { id: question.id, delta: "Because" } });
  hub.publish("recap", { event: "player", data: { seek: 4000 } });
  for (const stream of [first, second]) {
    const frames = await stream.next(3);
    assert.deepEqual(
      frames.map((frame) => frame.event),
      ["question", "answer", "player"],
    );
  }
  hub.publish("other", { event: "player", data: { seek: 1 } });
  assert.deepEqual(JSON.parse((await other.next(2))[1]?.data ?? "null"), { seek: 1 });

  first.close();
  while (hub.count("recap") > 1) await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(hub.count("recap"), 1);
  second.close();
  other.close();
  while (hub.count("recap") + hub.count("other") > 0) await new Promise((resolve) => setTimeout(resolve, 5));
});

class SlowClient {
  readonly written: string[] = [];
  writableLength = 0;
  destroyed = false;
  ended = false;
  keepAlive: number | null = null;
  readonly socket = { setKeepAlive: (_enable: boolean, delay: number) => void (this.keepAlive = delay) };
  private onClose: (() => void) | null = null;

  writeHead() {
    return this;
  }
  write(chunk: string) {
    this.written.push(chunk);
    this.writableLength += chunk.length;
    return false;
  }
  end() {
    this.ended = true;
    this.onClose?.();
  }
  destroy() {
    this.destroyed = true;
    this.onClose?.();
  }
  on(_event: "close", listener: () => void) {
    this.onClose = listener;
    return this;
  }
}

test("closes a stream whose client does not read, and caps how many are open", () => {
  const hub = new EventHub(5, 2, 200);
  const slow = new SlowClient();
  const fine = new SlowClient();
  assert.equal(hub.open("recap", slow, []), true);
  assert.equal(hub.open("recap", fine, []), true);
  assert.equal(hub.open("recap", new SlowClient(), []), false);
  assert.equal(hub.count(), 2);
  for (let index = 0; index < 10; index++) {
    hub.publish("recap", { event: "answer", data: { id: "a", delta: "x".repeat(50) } });
    fine.writableLength = 0;
  }
  assert.equal(slow.destroyed, true);
  assert.equal(fine.destroyed, false);
  assert.ok(slow.written.length < 10);
  assert.equal(hub.count(), 1);
  assert.equal(hub.open("recap", new SlowClient(), []), true);
});

test("lets a new stream of a recap replace its oldest one, and keeps its socket alive", () => {
  const hub = new EventHub(2, 10, 1024);
  const [one, two, three, other] = [new SlowClient(), new SlowClient(), new SlowClient(), new SlowClient()];
  assert.equal(hub.open("recap", one, []), true);
  assert.equal(hub.open("recap", two, []), true);
  assert.equal(hub.open("other", other, []), true);
  assert.equal(hub.open("recap", three, []), true);
  assert.equal(one.ended, true);
  assert.equal(one.written[one.written.length - 1], 'event: closed\ndata: {"reason":"replaced"}\n\n');
  assert.equal(two.ended, false);
  assert.equal(two.destroyed, false);
  assert.equal(other.destroyed, false);
  assert.equal(hub.count("recap"), 2);
  assert.equal(hub.count(), 3);
  assert.equal(three.keepAlive, 30_000);
  hub.publish("recap", { event: "player", data: { seek: 1 } });
  assert.equal(one.written.some((chunk) => chunk.includes("seek")), false);
  assert.equal(three.written.some((chunk) => chunk.includes("seek")), true);
});
