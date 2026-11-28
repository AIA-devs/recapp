import assert from "node:assert/strict";
import { test } from "node:test";
import { Pacer } from "./pacer.js";

test("small messages go at once until the burst is used up", () => {
  const pacer = new Pacer(0, 1000, 500);
  assert.equal(pacer.take(200, 0), 0);
  assert.equal(pacer.take(200, 0), 0);
  assert.equal(pacer.take(200, 0), 100);
  assert.equal(pacer.take(200, 100), 0);
});

test("a long paste is spread out to the rate the server accepts", () => {
  const pacer = new Pacer(0, 128 * 1024, 64 * 1024);
  let now = 0;
  let sent = 0;
  for (let chunk = 0; chunk < 20; chunk++) {
    for (let wait = pacer.take(30_000, now); wait > 0; wait = pacer.take(30_000, now)) now += wait;
    sent += 30_000;
  }
  assert.ok(sent / (now / 1000) <= 256 * 1024, `sent ${sent} bytes in ${now} ms`);
  assert.ok(now > 3000);
});

test("a message larger than the burst still goes once the bucket is full", () => {
  const pacer = new Pacer(0, 1000, 500);
  assert.equal(pacer.take(900, 0), 0);
  assert.equal(pacer.take(900, 0), 500);
  assert.equal(pacer.take(900, 500), 0);
});
