const BITRATES_V1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0];
const BITRATES_V2_L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0];
const SAMPLE_RATES: Record<number, number[]> = {
  3: [44100, 48000, 32000],
  2: [22050, 24000, 16000],
  0: [11025, 12000, 8000],
};

function tagLength(audio: Buffer): number {
  if (audio.length < 10 || audio.toString("latin1", 0, 3) !== "ID3") return 0;
  const size = ((audio[6] ?? 0) << 21) | ((audio[7] ?? 0) << 14) | ((audio[8] ?? 0) << 7) | (audio[9] ?? 0);
  return 10 + size;
}

const INFO_TAGS = ["Xing", "Info"];
const INFO_SEARCH_BYTES = 40;
const ENCODER = /^[A-Za-z][A-Za-z0-9.]{3}/;

function gaplessSamples(frame: Buffer): number | null {
  const at = INFO_TAGS.map((tag) => frame.indexOf(tag, 4, "latin1")).find((index) => index !== -1 && index < INFO_SEARCH_BYTES);
  if (at === undefined || at + 8 > frame.length) return null;
  const flags = frame.readUInt32BE(at + 4);
  let encoder = at + 8;
  if (flags & 0x1) encoder += 4;
  if (flags & 0x2) encoder += 4;
  if (flags & 0x4) encoder += 100;
  if (flags & 0x8) encoder += 4;
  if (encoder + 24 > frame.length || !ENCODER.test(frame.toString("latin1", encoder, encoder + 4))) return 0;
  const first = frame[encoder + 21] ?? 0;
  const middle = frame[encoder + 22] ?? 0;
  const last = frame[encoder + 23] ?? 0;
  return ((first << 4) | (middle >> 4)) + (((middle & 0x0f) << 8) | last);
}

export function mp3DurationMs(audio: Buffer): number {
  let offset = tagLength(audio);
  let seconds = 0;
  let leading = true;
  while (offset + 4 <= audio.length) {
    const first = audio[offset] ?? 0;
    const second = audio[offset + 1] ?? 0;
    const third = audio[offset + 2] ?? 0;
    if (first !== 0xff || (second & 0xe0) !== 0xe0) {
      offset += 1;
      continue;
    }
    const version = (second >> 3) & 0x03;
    const layer = (second >> 1) & 0x03;
    const rates = SAMPLE_RATES[version];
    const sampleRate = rates?.[(third >> 2) & 0x03];
    const kilobits = (version === 3 ? BITRATES_V1_L3 : BITRATES_V2_L3)[(third >> 4) & 0x0f] ?? 0;
    if (layer !== 1 || !sampleRate || kilobits === 0) {
      offset += 1;
      continue;
    }
    const padding = (third >> 1) & 0x01;
    const samples = version === 3 ? 1152 : 576;
    const size = Math.floor(((samples / 8) * kilobits * 1000) / sampleRate) + padding;
    if (size < 4) {
      offset += 1;
      continue;
    }
    const trimmed = leading ? gaplessSamples(audio.subarray(offset, offset + size)) : null;
    leading = false;
    if (trimmed === null) seconds += samples / sampleRate;
    else seconds -= trimmed / sampleRate;
    offset += size;
  }
  return Math.max(0, Math.round(seconds * 1000));
}
