import { ALIVE_PATH, AWAY_COOKIE, OUTSIDE_MARK, PROTOCOL, STALLED_MARK } from "../protocol.js";
import { driver, type DriverConfig } from "./page.js";
import { aimScroll, changedSpan, eased, resultScroll, watchChanges } from "../../player/scroll.js";
import { restoreSession, SESSION_MARK, SESSION_PATH, SIGN_IN_MARK, type PageSession } from "../../signin.js";

export const DRIVER_DEFAULTS: Omit<DriverConfig, "stageOrigin" | "session"> = Object.freeze({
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
  sessionPath: SESSION_PATH,
  sessionMark: SESSION_MARK,
  sessionSyncMs: 15_000,
  signInMark: SIGN_IN_MARK,
  signInSettleMs: 10_000,
  outsideMark: OUTSIDE_MARK,
  awayCookie: AWAY_COOKIE,
});

export function driverSource(stageOrigin: string | null, overrides: Partial<Omit<DriverConfig, "stageOrigin" | "session">> = {}, session: PageSession | null = null): string {
  const config: DriverConfig = { ...DRIVER_DEFAULTS, ...overrides, stageOrigin, session };
  const view = `{ aimScroll: ${aimScroll.toString()}, resultScroll: ${resultScroll.toString()}, watchChanges: ${watchChanges.toString()}, changedSpan: ${changedSpan.toString()}, eased: ${eased.toString()}, restoreSession: ${restoreSession.toString()} }`;
  return `(${driver.toString()})(${JSON.stringify(config).replace(/</g, "\\u003c")}, ${view});\n`;
}
