export const UPLOAD_RATE = 16_000;
export const WAV_HEADER_BYTES = 44;

export function downsample(samples: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (!(fromRate > toRate) || toRate <= 0) return samples;
  const ratio = fromRate / toRate;
  const length = Math.floor(samples.length / ratio);
  const result = new Float32Array(length);
  for (let index = 0; index < length; index++) {
    const from = Math.floor(index * ratio);
    const to = Math.min(samples.length, Math.max(from + 1, Math.floor((index + 1) * ratio)));
    let sum = 0;
    for (let at = from; at < to; at++) sum += samples[at] ?? 0;
    result[index] = sum / (to - from);
  }
  return result;
}

export function wavBytes(samples: Float32Array, sampleRate: number): Uint8Array {
  const bytes = new Uint8Array(WAV_HEADER_BYTES + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (offset: number, value: string) => {
    for (let index = 0; index < value.length; index++) view.setUint8(offset + index, value.charCodeAt(index));
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let index = 0; index < samples.length; index++) {
    const sample = Math.max(-1, Math.min(1, samples[index] ?? 0));
    view.setInt16(WAV_HEADER_BYTES + index * 2, Math.round(sample < 0 ? sample * 0x8000 : sample * 0x7fff), true);
  }
  return bytes;
}

export function uploadWav(samples: Float32Array, sampleRate: number, maxBytes: number): Uint8Array {
  const rate = sampleRate > UPLOAD_RATE ? UPLOAD_RATE : sampleRate;
  const reduced = downsample(samples, sampleRate, rate);
  const room = Math.max(0, Math.floor((maxBytes - WAV_HEADER_BYTES) / 2));
  return wavBytes(reduced.length > room ? reduced.subarray(0, room) : reduced, rate);
}
