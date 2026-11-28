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

function infoFrame(encoder: string, delay: number, padding: number): Buffer {
  const audio = frames(1);
  audio.write("Info", 36, "latin1");
  audio.writeUInt32BE(0x0f, 40);
  const tag = 36 + 8 + 4 + 4 + 100 + 4;
  audio.write(encoder, tag, "latin1");
  audio.set([delay >> 4, ((delay & 0x0f) << 4) | (padding >> 8), padding & 0xff], tag + 21);
  return audio;
}

test("does not count the frame that only describes the file, and leaves out the encoder's delay and padding", () => {
  const audio = Buffer.concat([infoFrame("Lavf\0\0\0\0\0", 576, 704), frames(74)]);
  assert.equal(mp3DurationMs(audio), Math.round(((74 * 1152 - 576 - 704) / 44100) * 1000));
  assert.equal(mp3DurationMs(audio), 1904);
  assert.equal(mp3DurationMs(Buffer.concat([infoFrame("LAME3.100", 576, 1600), frames(10)])), Math.round(((10 * 1152 - 2176) / 44100) * 1000));
});

test("with a describing frame but no encoder tag, drops only that frame", () => {
  const bare = infoFrame("\0\0\0\0", 0, 0);
  assert.equal(mp3DurationMs(Buffer.concat([bare, frames(10)])), mp3DurationMs(frames(10)));
});
