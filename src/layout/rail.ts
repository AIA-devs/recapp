export const RAIL_MIN_WIDTH = 260;

export interface StageRoom {
  width: number;
  height: number;
  ratio: number;
  address: number;
  gap: number;
}

export function frameWidth({ width, height, ratio, address }: StageRoom): number {
  return Math.max(0, Math.min(width, (height - address) * ratio));
}

export function railWidth(room: StageRoom): number {
  return Math.max(0, room.width - frameWidth(room) - room.gap);
}

export function railFits(room: StageRoom, least: number = RAIL_MIN_WIDTH): boolean {
  return room.width > 0 && room.height > room.address && railWidth(room) >= least;
}
