import assert from "node:assert/strict";
import { test } from "node:test";
import { mp3DurationMs } from "./mp3.js";

function frames(count: number): Buffer {
  const size = Math.floor((144 * 128000) / 44100);
  const audio = Buffer.alloc(count * size);
  for (let index = 0; index < count; index += 1) audio.set([0xff, 0xfb, 0x90, 0x00], index * size);
  return audio;
}

test("adds up the frames of an mp3 file", () => {
  assert.equal(mp3DurationMs(frames(100)), Math.round(((100 * 1152) / 44100) * 1000));
});

test("skips the tag in front of the first frame", () => {
  const tag = Buffer.alloc(10 + 300);
  tag.write("ID3", 0, "latin1");
  tag.set([0x00, 0x00, 0x02, 0x2c], 6);
  assert.equal(mp3DurationMs(Buffer.concat([tag, frames(10)])), mp3DurationMs(frames(10)));
});

test("gives zero for bytes that are not mp3", () => {
  assert.equal(mp3DurationMs(Buffer.from("not audio at all")), 0);
  assert.equal(mp3DurationMs(Buffer.alloc(0)), 0);
});
