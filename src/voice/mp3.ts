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

export function mp3DurationMs(audio: Buffer): number {
  let offset = tagLength(audio);
  let seconds = 0;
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
    seconds += samples / sampleRate;
    offset += size;
  }
  return Math.round(seconds * 1000);
}
