import type { IncomingMessage } from "node:http";
import type { Verdict } from "../access.js";
import { embedOrigins } from "../config.js";
import type { PageSession, PostedSession } from "../signin.js";
import { driverSource } from "./driver/source.js";
import { startEmbedProxy, type EmbedProxy } from "./proxy.js";

export { openHeadlessFrame, type HeadlessFrame, type HeadlessOptions } from "./headless.js";
export { localEmbedOrigin, renderPage } from "./picture.js";
export type { EmbedProxy } from "./proxy.js";
export type { EmbedAddress } from "./protocol.js";

export interface EmbedGate {
  viewer(req: IncomingMessage): Verdict;
}

export interface EmbedSettings {
  gate: EmbedGate;
  host: string;
  port: number;
  holdMs?: number;
  slowPageMs?: number;
}

export interface EmbedExtras {
  port?: number;
  session?: () => PageSession | null;
  onSession?: (posted: PostedSession) => void;
  cookies?: () => Record<string, string> | null;
}

export type EmbedStarter = (productUrl: string, onUse: () => void, extras?: EmbedExtras) => Promise<EmbedProxy>;

export function wantedPort(raw: string | undefined): number | undefined {
  const port = Number(raw);
  return Number.isInteger(port) && port > 0 && port < 65536 ? port : undefined;
}

export function embedProxies(settings: EmbedSettings): EmbedStarter {
  return (productUrl, onUse, extras = {}) =>
    startEmbedProxy({
      target: productUrl,
      host: settings.host,
      recappPort: settings.port,
      admit: (req) => settings.gate.viewer(req),
      driver: (stageOrigin) => driverSource(stageOrigin, {}, extras.session?.() ?? null),
      ancestors: embedOrigins(),
      onUse,
      onSession: extras.onSession,
      cookies: extras.cookies,
      holdMs: settings.holdMs,
      slowPageMs: settings.slowPageMs,
      port: wantedPort(process.env.RECAPP_EMBED_PORT),
      exactPort: extras.port,
    });
}
