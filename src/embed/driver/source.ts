import { ALIVE_PATH, PROTOCOL, STALLED_MARK } from "../protocol.js";
import { driver, type DriverConfig } from "./page.js";
import { aimScroll, changedSpan, eased, resultScroll, watchChanges } from "../../player/scroll.js";

export const DRIVER_DEFAULTS: Omit<DriverConfig, "stageOrigin"> = Object.freeze({
  protocol: PROTOCOL,
  freshPrefixes: null,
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

export function driverSource(stageOrigin: string | null, overrides: Partial<Omit<DriverConfig, "stageOrigin">> = {}): string {
  const config: DriverConfig = { ...DRIVER_DEFAULTS, ...overrides, stageOrigin };
  const view = `{ aimScroll: ${aimScroll.toString()}, resultScroll: ${resultScroll.toString()}, watchChanges: ${watchChanges.toString()}, changedSpan: ${changedSpan.toString()}, eased: ${eased.toString()} }`;
  return `(${driver.toString()})(${JSON.stringify(config)}, ${view});\n`;
}
