import { ALIVE_PATH, PROTOCOL, STALLED_MARK } from "../protocol.js";
import { driver, type DriverConfig } from "./page.js";

export const DRIVER_DEFAULTS: Omit<DriverConfig, "stageOrigin"> = Object.freeze({
  protocol: PROTOCOL,
  targetTimeoutMs: 4000,
  keyGapMs: 45,
  quietMs: 120,
  settleLimitMs: 2500,
  outlineLimit: 6000,
  stalledMark: STALLED_MARK,
  alivePath: ALIVE_PATH,
  aliveGapMs: 400,
  leavingLimitMs: 30_000,
});

export function driverSource(stageOrigin: string, overrides: Partial<Omit<DriverConfig, "stageOrigin">> = {}): string {
  const config: DriverConfig = { ...DRIVER_DEFAULTS, ...overrides, stageOrigin };
  return `(${driver.toString()})(${JSON.stringify(config)});\n`;
}
