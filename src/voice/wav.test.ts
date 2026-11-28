import assert from "node:assert/strict";
import { test } from "node:test";
import { wavDurationMs } from "./fake.js";
import { downsample, uploadWav, wavBytes } from "./wav.js";

test("a wav file has the header players expect", () => {
  const bytes = Buffer.from(wavBytes(new Float32Array([0, 1, -1, 0.5]), 16_000));
  assert.equal(bytes.length, 52);
  assert.equal(bytes.toString("latin1", 0, 4), "RIFF");
  assert.equal(bytes.readUInt32LE(4), 44);
  assert.equal(bytes.toString("latin1", 8, 16), "WAVEfmt ");
  assert.equal(bytes.readUInt16LE(20), 1);
  assert.equal(bytes.readUInt16LE(22), 1);
  assert.equal(bytes.readUInt32LE(24), 16_000);
  assert.equal(bytes.readUInt32LE(28), 32_000);
  assert.equal(bytes.readUInt16LE(34), 16);
  assert.equal(bytes.readUInt32LE(40), 8);
  assert.deepEqual([bytes.readInt16LE(44), bytes.readInt16LE(46), bytes.readInt16LE(48), bytes.readInt16LE(50)], [0, 32767, -32768, 16384]);
});

test("samples outside the range are clipped", () => {
  const bytes = Buffer.from(wavBytes(new Float32Array([2, -3]), 16_000));
  assert.deepEqual([bytes.readInt16LE(44), bytes.readInt16LE(46)], [32767, -32768]);
});

test("48 kHz becomes 16 kHz by averaging", () => {
  const reduced = downsample(new Float32Array([0.3, 0.3, 0.3, 0.6, 0.6, 0.6, -0.9, 0, 0.9]), 48_000, 16_000);
  assert.equal(reduced.length, 3);
  assert.ok(Math.abs((reduced[0] ?? 0) - 0.3) < 1e-6);
  assert.ok(Math.abs((reduced[1] ?? 0) - 0.6) < 1e-6);
  assert.ok(Math.abs(reduced[2] ?? 1) < 1e-6);
  const same = new Float32Array([0.1, 0.2]);
  assert.equal(downsample(same, 16_000, 16_000), same);
});

test("44.1 kHz keeps its length in time", () => {
  const second = new Float32Array(44_100).fill(0.25);
  assert.equal(downsample(second, 44_100, 16_000).length, 16_000);
});

test("a minute of speech stays under 2 MB and keeps its length", () => {
  const minute = new Float32Array(48_000 * 60);
  const bytes = uploadWav(minute, 48_000, 2 * 1024 * 1024);
  assert.equal(bytes.length, 44 + 16_000 * 60 * 2);
  assert.ok(bytes.length < 2 * 1024 * 1024);
  assert.equal(wavDurationMs(Buffer.from(bytes)), 60_000);
});

test("a recording that would be too large is cut to the limit", () => {
  const bytes = uploadWav(new Float32Array(16_000 * 10), 16_000, 44 + 3200);
  assert.equal(bytes.length, 44 + 3200);
});
