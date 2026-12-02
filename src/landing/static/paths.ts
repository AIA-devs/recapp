export const DEMO_FOLDER = "demo";
export const DATA_FOLDER = "data";
export const LIBRARY_PATH = "lib/visuals.js";
export const RECAP_FILE = "recap.json";
export const BRIDGE_FILE = "bridge.json";
export const LINES_FILE = "lines.json";
export const SNAPSHOTS_FOLDER = "snapshots";
export const PICTURES_FOLDER = "pictures";
export const VOICE_FOLDER = "voice";
export const ASK_PATH = "/api/ask";
export const TRANSCRIBE_PATH = "/api/transcribe";

export function demoDataUrl(base: string, recapId: string, ...parts: string[]): string {
  return `${base}${DATA_FOLDER}/${[recapId, ...parts].map(encodeURIComponent).join("/")}`;
}

export function demoLibraryUrl(base: string): string {
  return `${base}${LIBRARY_PATH}`;
}

export function transcribeUrl(recapId: string): string {
  return `${TRANSCRIBE_PATH}?recap=${encodeURIComponent(recapId)}`;
}
