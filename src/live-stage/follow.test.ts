import assert from "node:assert/strict";
import { test } from "node:test";
import { Follower, type Watched } from "./follow.js";

const PLAYING: Watched = { mode: "show", playing: true, layout: "browser", target: 0, open: true };

function run(follower: Follower, frames: Partial<Watched>[]): (number | null)[] {
  return frames.map((frame) => follower.next({ ...PLAYING, ...frame }));
}

test("while the show plays, each new snapshot on screen is asked for once", () => {
  assert.deepEqual(run(new Follower(), [{ target: 0 }, { target: 0 }, { target: 1 }, { target: 1 }, { target: 2 }]), [0, null, 1, null, 2]);
});

test("a seek while playing asks for the snapshot it lands on, backwards too", () => {
  assert.deepEqual(run(new Follower(), [{ target: 3 }, { target: 1 }, { target: 1 }]), [3, 1, null]);
});

test("nothing is asked while the show is paused, and playing again asks for the snapshot on screen", () => {
  assert.deepEqual(run(new Follower(), [{ target: 2 }, { playing: false, target: 2 }, { playing: false, target: 4 }, { target: 2 }]), [2, null, null, 2]);
});

test("a picture that hides the page, or a moment with nothing to restore to, asks for nothing", () => {
  assert.deepEqual(run(new Follower(), [{ layout: "diagram", target: 1 }, { target: null }, { layout: "browser", target: 1 }]), [null, null, 1]);
});

test("nothing is asked while the live page is on the stage or the tab cannot follow, and the show asks again after", () => {
  assert.deepEqual(run(new Follower(), [{ target: 1 }, { mode: "live", target: 1 }, { mode: "going", target: 1 }, { open: false, target: 1 }, { target: 1 }]), [1, null, null, null, 1]);
});
