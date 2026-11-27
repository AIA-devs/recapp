import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";
import { IdleTimer } from "./idle.js";

const TEN_MINUTES = 10 * 60_000;

let fired = 0;

function timer(): IdleTimer {
  fired = 0;
  return new IdleTimer(TEN_MINUTES, () => {
    fired++;
  });
}

beforeEach(() => mock.timers.enable({ apis: ["setTimeout"] }));
afterEach(() => mock.timers.reset());

test("it fires once after the idle time with nobody watching and nothing done", () => {
  const idle = timer();
  idle.start();
  mock.timers.tick(TEN_MINUTES - 1);
  assert.equal(fired, 0);
  mock.timers.tick(1);
  assert.equal(fired, 1);
  mock.timers.tick(TEN_MINUTES * 3);
  assert.equal(fired, 1);
});

test("it does nothing until it is started", () => {
  const idle = timer();
  idle.touch();
  idle.hold();
  idle.release();
  mock.timers.tick(TEN_MINUTES * 2);
  assert.equal(fired, 0);
});

test("an action starts the wait again", () => {
  const idle = timer();
  idle.start();
  mock.timers.tick(TEN_MINUTES - 1000);
  idle.touch();
  mock.timers.tick(TEN_MINUTES - 1);
  assert.equal(fired, 0);
  mock.timers.tick(1);
  assert.equal(fired, 1);
});

test("it never fires while a stream client is connected", () => {
  const idle = timer();
  idle.start();
  idle.hold();
  mock.timers.tick(TEN_MINUTES * 5);
  idle.touch();
  mock.timers.tick(TEN_MINUTES * 5);
  assert.equal(fired, 0);
});

test("the wait starts when the last client leaves", () => {
  const idle = timer();
  idle.start();
  idle.hold();
  idle.hold();
  mock.timers.tick(TEN_MINUTES * 2);
  idle.release();
  mock.timers.tick(TEN_MINUTES * 2);
  assert.equal(fired, 0);
  idle.release();
  mock.timers.tick(TEN_MINUTES - 1);
  assert.equal(fired, 0);
  mock.timers.tick(1);
  assert.equal(fired, 1);
});

test("a client that connected before the start still holds it", () => {
  const idle = timer();
  idle.hold();
  idle.start();
  mock.timers.tick(TEN_MINUTES * 2);
  assert.equal(fired, 0);
  idle.release();
  mock.timers.tick(TEN_MINUTES);
  assert.equal(fired, 1);
});

test("stopping cancels the wait, and starting again counts from zero", () => {
  const idle = timer();
  idle.start();
  mock.timers.tick(TEN_MINUTES - 1);
  idle.stop();
  mock.timers.tick(TEN_MINUTES * 2);
  assert.equal(fired, 0);
  idle.touch();
  mock.timers.tick(TEN_MINUTES * 2);
  assert.equal(fired, 0);
  idle.start();
  mock.timers.tick(TEN_MINUTES);
  assert.equal(fired, 1);
});

test("after firing it waits to be started again", () => {
  const idle = timer();
  idle.start();
  mock.timers.tick(TEN_MINUTES);
  idle.touch();
  mock.timers.tick(TEN_MINUTES * 2);
  assert.equal(fired, 1);
  idle.start();
  mock.timers.tick(TEN_MINUTES);
  assert.equal(fired, 2);
});

test("releasing more often than holding does not block later holds", () => {
  const idle = timer();
  idle.start();
  idle.release();
  idle.release();
  idle.hold();
  mock.timers.tick(TEN_MINUTES * 2);
  assert.equal(fired, 0);
});

test("work in progress holds it like a client, and the wait starts when the work ends", () => {
  const idle = timer();
  idle.start();
  mock.timers.tick(TEN_MINUTES - 1);
  idle.hold();
  mock.timers.tick(TEN_MINUTES * 2);
  assert.equal(fired, 0);
  idle.release();
  mock.timers.tick(TEN_MINUTES - 1);
  assert.equal(fired, 0);
  mock.timers.tick(1);
  assert.equal(fired, 1);
});
