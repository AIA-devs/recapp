export const MAX_RECORDING_BYTES = 2 * 1024 * 1024;
export const RECORDING_TYPES = ["audio/webm", "audio/mp4", "audio/ogg", "audio/wav"] as const;

export function recordingType(header: string | null | undefined): string | null {
  const type = (header ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  return (RECORDING_TYPES as readonly string[]).includes(type) ? type : null;
}
